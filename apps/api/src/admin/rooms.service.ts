import { HttpStatus, Injectable } from '@nestjs/common';
import type { Room } from '@prisma/client';
import { ApiErrorCode, FieldErrorCode } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { isUniqueViolation } from '../common/transactions';
import { FieldErrors } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';

/**
 * A room number: 1 to 10 letters, digits or "-" ("101", "12A", "B-204").
 * Text, as in the schema (decision of Güney). The narrow alphabet keeps it safe
 * inside a URL path (/admin/rooms/:number) and inside the QR token payload.
 */
const ROOM_NUMBER = /^[A-Za-z0-9-]{1,10}$/;

export function parseRoomNumber(value: unknown, errors: FieldErrors, field = 'roomNumber'): string | null {
  if (value === undefined || value === null || value === '') {
    errors.add(field, FieldErrorCode.REQUIRED);
    return null;
  }
  if (typeof value !== 'string' || !ROOM_NUMBER.test(value)) {
    errors.add(field, FieldErrorCode.INVALID);
    return null;
  }
  return value;
}

export const roomNotFound = () => new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'Room not found');

/** Rooms (US-ADMIN-01). A room is deactivated, never erased (D-ADMIN-1). */
@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * GET /admin/rooms (approved by Güney for the admin screens, PR #11): every
   * room, active and inactive, with its number of requests over all time.
   * Sorted by number, digits compared as numbers ("9" before "10").
   */
  async listAll(): Promise<(Room & { requestCount: number })[]> {
    const rows = await this.prisma.room.findMany({ include: { _count: { select: { requests: true } } } });
    return rows
      .map(({ _count, ...room }) => ({ ...room, requestCount: _count.requests }))
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, 'en', { numeric: true }));
  }

  /**
   * POST /admin/rooms `{ roomNumber }`.
   * - New number: created (201).
   * - Number of an active room: 409 ALREADY_EXISTS (US-ADMIN-01 1.2).
   * - Number of a deactivated room: the room is active again (200, `created`
   *   false). The schema allows one row per number and D-ADMIN-1 keeps the old
   *   row, so this is the only way to bring a room back. Its old QR codes work
   *   again, because a token depends only on the room number.
   */
  async create(body: unknown): Promise<{ room: Room; created: boolean }> {
    const errors = new FieldErrors();
    const roomNumber = parseRoomNumber(
      typeof body === 'object' && body !== null ? (body as Record<string, unknown>).roomNumber : undefined,
      errors,
    );
    errors.throwIfAny();

    const existing = await this.prisma.room.findUnique({ where: { roomNumber: roomNumber! } });
    if (existing?.isActive) throw alreadyExists();
    if (existing) {
      const room = await this.prisma.room.update({ where: { id: existing.id }, data: { isActive: true } });
      return { room, created: false };
    }
    try {
      return { room: await this.prisma.room.create({ data: { roomNumber: roomNumber! } }), created: true };
    } catch (err) {
      // Two creates of the same number at the same moment: the unique index decides.
      if (isUniqueViolation(err)) throw alreadyExists();
      throw err;
    }
  }

  /**
   * DELETE /admin/rooms/:number: deactivates the room. Its QR token is refused
   * from now on (QrTokenGuard checks isActive, US-QR-01 1.4); its requests stay
   * and still count on the dashboard (US-ADMIN-01 1.3). Repeating it changes nothing.
   */
  async deactivate(roomNumber: string): Promise<Room> {
    const room = await this.prisma.room.findUnique({ where: { roomNumber } });
    if (!room) throw roomNotFound();
    if (!room.isActive) return room;
    return this.prisma.room.update({ where: { id: room.id }, data: { isActive: false } });
  }
}

const alreadyExists = () =>
  new ApiException(HttpStatus.CONFLICT, ApiErrorCode.ALREADY_EXISTS, 'A room with this number already exists');
