import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { Room } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { Readable } from 'stream';
import { ActorType, ApiErrorCode, RequestStatus, UserRole } from '@qrest/shared';
import type { AuthUser } from '../auth/auth-user';
import { ApiException } from '../common/api-exception';
import { isUuid } from '../common/uuid';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { StorageService } from '../storage/storage.service';
import { TriageService } from '../triage/triage.service';
import { ActiveCategory, parseGuestForm, UploadedPhoto } from './guest-form';
import { REQUEST_INCLUDE, RequestWithRelations } from './request-json';
import { OPEN_STATUSES } from './transitions';

/** D-QR-3 and D-6: a finished request stays visible (and ratable) to the guest for 24 hours. */
export const GUEST_WINDOW_MS = 24 * 60 * 60 * 1000;

/** When a request was finished: the DONE time for DONE and RATED, the cancel time for CANCELLED; null while open. */
export function finishedAt(request: { status: string; completedAt: Date | null; cancelledAt: Date | null }): Date | null {
  if (request.status === RequestStatus.DONE || request.status === RequestStatus.RATED) return request.completedAt;
  if (request.status === RequestStatus.CANCELLED) return request.cancelledAt;
  return null;
}

/**
 * D-QR-3: the guest sees open requests always, finished ones for 24 hours after
 * they were finished. The same rule, as a WHERE clause, is in listForRoom.
 */
export function isVisibleToGuest(
  request: { status: string; completedAt: Date | null; cancelledAt: Date | null },
  now: Date,
): boolean {
  if (OPEN_STATUSES.includes(request.status as RequestStatus)) return true;
  const finished = finishedAt(request);
  return finished !== null && now.getTime() - finished.getTime() <= GUEST_WINDOW_MS;
}

const notFound = () => new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'Request not found');

/**
 * Creates requests, lists and reads them (components.md section 2). It never
 * changes a request after creation; that is RequestLifecycleService's job.
 */
@Injectable()
export class RequestsService {
  private readonly logger = new Logger(RequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeService,
    private readonly triage: TriageService,
  ) {}

  /**
   * POST /g/:qrToken/requests (create-request.puml; components.md 5.3).
   *
   * `created` is false when this room already sent a form with the same
   * idempotency key: the existing request is returned and nothing is written
   * (US-FORM-04 4.2). One INSERT ... ON CONFLICT decides that, never a read
   * before it, so two submissions at the same moment are handled by the database.
   */
  async create(
    room: Room,
    form: unknown,
    photo: UploadedPhoto | undefined,
    idempotencyKey: unknown,
  ): Promise<{ request: RequestWithRelations; created: boolean }> {
    const activeCategories = await this.prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, nameEN: true, departmentId: true, slaTargetMinutes: true },
    });
    const valid = parseGuestForm(form, photo, idempotencyKey, activeCategories);

    let imageObjectKey: string | null = null;
    if (valid.photo) {
      // Only to avoid a needless upload when the form is sent again; the insert
      // below still decides (components.md 5.3).
      if (valid.idempotencyKey) {
        const existing = await this.findByIdempotencyKey(room.id, valid.idempotencyKey);
        if (existing) return { request: existing, created: false };
      }
      // Before the insert: when the storage fails (503), nothing is saved.
      imageObjectKey = await this.storage.putPhoto(valid.photo);
    }

    // One clock for the row and its first history record (components.md 5.1).
    const now = new Date();
    const id = randomUUID(); // Prisma's @default(uuid()) is made by the client, so raw SQL must set the id.
    const inserted = await this.prisma.$transaction(async (tx) => {
      // Tagged template: every ${...} is sent as a query parameter, never pasted
      // into the SQL text, so a description like "'; DROP TABLE ..." stays text.
      // The timestamp is sent as UTC text and stored as written, the same way
      // Prisma stores DateTime in a TIMESTAMP(3) column.
      const rows = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO "Request" (
          "id", "roomId", "categoryId", "description", "status", "priority",
          "slaTargetMinutes", "createdAt", "imageObjectKey", "idempotencyKey", "triageSource"
        ) VALUES (
          ${id}::uuid, ${room.id}::uuid, ${valid.category.id}::uuid, ${valid.description},
          'CREATED'::"RequestStatus", 'NORMAL'::"RequestPriority",
          ${valid.category.slaTargetMinutes}, ${now.toISOString()}::timestamp(3),
          ${imageObjectKey}, ${valid.idempotencyKey}, 'NONE'::"TriageSource"
        )
        ON CONFLICT ("roomId", "idempotencyKey") DO NOTHING
        RETURNING "id"`;
      if (rows.length === 0) return false;
      await tx.requestHistory.create({
        data: {
          requestId: id,
          actorType: ActorType.GUEST,
          actorUserId: null,
          oldStatus: null,
          newStatus: RequestStatus.CREATED,
          createdAt: now,
        },
      });
      return true;
    });

    if (!inserted) {
      // ON CONFLICT only happens with a key. The other insert has committed by
      // now: PostgreSQL made this one wait for it on the unique index.
      const existing = await this.findByIdempotencyKey(room.id, valid.idempotencyKey!);
      if (!existing) throw new Error('Idempotency conflict without an existing request');
      return { request: existing, created: false };
    }

    // After the commit, before the event (create-request.puml): the model may take
    // up to 3 s (D-AI-3), which must not hold the transaction open, and the staff
    // screens should receive the request with its suggestion.
    await this.applyTriage(id, valid.description, valid.category.id, activeCategories);

    const request = await this.prisma.request.findUniqueOrThrow({ where: { id }, include: REQUEST_INCLUDE });
    this.realtime.publishRequestCreated(request);
    return { request, created: true };
  }

  /**
   * Stores the triage suggestion of a new request (suggest-triage.puml): the
   * suggested category, priority and staff member, their source, and the
   * suggested priority as the request's priority (D-AI-2). The status stays
   * CREATED and nobody is assigned (D-3).
   *
   * Triage never fails a request: if it throws, the request keeps the values of
   * "no suggestion" written at the insert (priority NORMAL, triageSource NONE),
   * which components.md 5.3 defines as complete and valid.
   */
  private async applyTriage(
    requestId: string,
    description: string,
    categoryId: string,
    activeCategories: (ActiveCategory & { nameEN: string })[],
  ): Promise<void> {
    try {
      const suggestion = await this.triage.suggest(
        description,
        categoryId,
        activeCategories.map((c) => c.nameEN),
      );
      // TriageService answers with names; the Request stores ids. With source
      // NONE nothing was suggested, so no suggested category is stored, even
      // though suggest() then falls back to the guest's own choice.
      const suggestedCategoryId =
        suggestion.source === 'NONE'
          ? null
          : (activeCategories.find((c) => c.nameEN === suggestion.category)?.id ?? null);
      const suggestedStaff = suggestion.assignee
        ? await this.prisma.user.findUnique({ where: { username: suggestion.assignee }, select: { id: true } })
        : null;

      await this.prisma.request.update({
        where: { id: requestId },
        data: {
          suggestedCategoryId,
          suggestedStaffId: suggestedStaff?.id ?? null,
          suggestedPriority: suggestion.priority,
          priority: suggestion.priority,
          triageSource: suggestion.source,
        },
      });
    } catch (err) {
      this.logger.warn(`Triage failed for request ${requestId}; kept without a suggestion: ${String(err)}`);
    }
  }

  /** GET /g/:qrToken/requests: the room's requests that the guest may see (D-QR-3), newest first. */
  listForRoom(room: Room, now = new Date()): Promise<RequestWithRelations[]> {
    const cutoff = new Date(now.getTime() - GUEST_WINDOW_MS);
    return this.prisma.request.findMany({
      where: {
        roomId: room.id,
        OR: [
          { status: { in: [...OPEN_STATUSES] } },
          { status: { in: [RequestStatus.DONE, RequestStatus.RATED] }, completedAt: { gte: cutoff } },
          { status: RequestStatus.CANCELLED, cancelledAt: { gte: cutoff } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: REQUEST_INCLUDE,
    });
  }

  /**
   * GET /g/:qrToken/requests/:id. 404 for an id that does not exist; 403 for a
   * request of another room (D-QR-1) or one finished more than 24 hours ago (D-QR-3).
   */
  async readForRoom(room: Room, id: string, now = new Date()): Promise<RequestWithRelations> {
    if (!isUuid(id)) throw notFound();
    const request = await this.prisma.request.findUnique({ where: { id }, include: REQUEST_INCLUDE });
    if (!request) throw notFound();
    if (request.roomId !== room.id || !isVisibleToGuest(request, now)) {
      throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.REQUEST_NOT_VISIBLE, 'This request is not visible from this room');
    }
    return request;
  }

  /**
   * GET /staff/requests: the open requests (CREATED, ASSIGNED, IN_PROGRESS; a done
   * or cancelled request leaves the queue, US-LC-03, US-LC-07). STAFF: only the own
   * department; MANAGER and ADMIN: all. HIGH first, then the oldest first
   * (US-AI-02 2.1). Also the catch-up after a reconnect (US-RT-03).
   */
  async listQueue(user: AuthUser): Promise<RequestWithRelations[]> {
    // A STAFF account always has a department (US-ADMIN-02 2.3). If one ever has
    // none, it sees nothing: `departmentId: undefined` would drop the filter and
    // show every department.
    if (user.role === UserRole.STAFF && !user.departmentId) return [];
    return this.prisma.request.findMany({
      where: {
        status: { in: [...OPEN_STATUSES] },
        ...(user.role === UserRole.STAFF ? { category: { departmentId: user.departmentId! } } : {}),
      },
      // PostgreSQL sorts an enum in declaration order (LOW, NORMAL, HIGH), so desc puts HIGH first.
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
      include: REQUEST_INCLUDE,
    });
  }

  /** GET /requests/:id. STAFF: only a request of the own department (403), components.md 2.2. */
  async read(user: AuthUser, id: string): Promise<RequestWithRelations> {
    if (!isUuid(id)) throw notFound();
    const request = await this.prisma.request.findUnique({ where: { id }, include: REQUEST_INCLUDE });
    if (!request) throw notFound();
    if (user.role === UserRole.STAFF && request.category.departmentId !== user.departmentId) {
      throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.OTHER_DEPARTMENT, 'This request belongs to another department');
    }
    return request;
  }

  /** GET /requests/:id/history: every record, oldest first, with the usernames of actor and owners (US-LC-10). */
  async history(user: AuthUser, id: string) {
    const request = await this.read(user, id);
    const records = await this.prisma.requestHistory.findMany({
      where: { requestId: request.id },
      orderBy: { createdAt: 'asc' },
    });
    const userIds = new Set<string>();
    for (const r of records) {
      for (const u of [r.actorUserId, r.oldAssignedStaffId, r.newAssignedStaffId]) if (u) userIds.add(u);
    }
    const users = await this.prisma.user.findMany({ where: { id: { in: [...userIds] } }, select: { id: true, username: true } });
    const usernames = new Map(users.map((u) => [u.id, u.username]));
    return { records, usernames };
  }

  /** The photo of a request whose access rule the caller has already checked (D-FORM-2). 404 without a photo. */
  openPhoto(request: { imageObjectKey: string | null }): Promise<Readable> {
    if (!request.imageObjectKey) throw new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'This request has no photo');
    return this.storage.getPhoto(request.imageObjectKey);
  }

  private findByIdempotencyKey(roomId: string, idempotencyKey: string): Promise<RequestWithRelations | null> {
    return this.prisma.request.findUnique({
      where: { roomId_idempotencyKey: { roomId, idempotencyKey } },
      include: REQUEST_INCLUDE,
    });
  }
}
