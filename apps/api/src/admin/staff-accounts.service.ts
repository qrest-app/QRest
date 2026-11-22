import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';
import { ApiErrorCode, FieldErrorCode, RequestStatus, UserRole } from '@qrest/shared';
import { AuthService } from '../auth/auth.service';
import { PasswordService } from '../auth/password.service';
import { ApiException } from '../common/api-exception';
import { isUniqueViolation, serializable } from '../common/transactions';
import { isUuid } from '../common/uuid';
import { bodyField, FieldErrors } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';
import { openRequestJson } from './admin-json';

/** 3 to 50 letters, digits, ".", "_" or "-": safe inside /admin/staff/:username. */
const USERNAME = /^[A-Za-z0-9._-]{3,50}$/;
/**
 * No length or character rule beyond "not empty": no requirement sets a password
 * policy, and the tests use short first passwords ("pw1"). 200 characters at most,
 * so nobody can make the server hash megabytes. Open point for the PR.
 */
const MAX_PASSWORD_LENGTH = 200;

/** Requests an account owns that are not finished (D-ADMIN-2). */
const OWNED_OPEN = [RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS];

const userNotFound = () => new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'Account not found');
const lastAdmin = () =>
  new ApiException(HttpStatus.CONFLICT, ApiErrorCode.LAST_ADMIN, 'The last active admin cannot be deactivated or demoted');

/**
 * Staff accounts (US-ADMIN-02). An account is deactivated, never erased
 * (D-ADMIN-1). The checks that read other rows before a write (last admin, open
 * requests) run in a SERIALIZABLE transaction, see `serializable`.
 */
@Injectable()
export class StaffAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly auth: AuthService,
  ) {}

  /**
   * GET /admin/staff (approved by Güney, PR #11): every account, inactive ones
   * included, sorted by username. `openRequests` counts the ASSIGNED and
   * IN_PROGRESS requests the account holds, the number that blocks a
   * deactivation (D-ADMIN-2), so the screen can say so before the click.
   */
  async listAll(): Promise<(User & { openRequests: number })[]> {
    const [users, open] = await Promise.all([
      this.prisma.user.findMany({ orderBy: { username: 'asc' } }),
      this.prisma.request.groupBy({
        by: ['assignedStaffId'],
        where: { status: { in: OWNED_OPEN }, assignedStaffId: { not: null } },
        _count: { _all: true },
      }),
    ]);
    const openByUser = new Map(open.map((row) => [row.assignedStaffId, row._count._all]));
    return users.map((user) => ({ ...user, openRequests: openByUser.get(user.id) ?? 0 }));
  }

  /** POST /admin/staff `{ username, password, role, departmentId }`; 409 for a used username (US-ADMIN-02 2.1, 2.2). */
  async create(body: unknown): Promise<User> {
    const errors = new FieldErrors();
    const username = bodyField(body, 'username');
    if (typeof username !== 'string' || !USERNAME.test(username)) {
      errors.add('username', username === undefined || username === '' ? FieldErrorCode.REQUIRED : FieldErrorCode.INVALID);
    }
    const password = this.parsePassword(bodyField(body, 'password'), errors);
    const role = this.parseRole(bodyField(body, 'role'), errors);
    const departmentId = await this.parseDepartment(role, bodyField(body, 'departmentId'), errors);
    errors.throwIfAny();

    const passwordHash = await this.passwords.hash(password!);
    try {
      return await this.prisma.user.create({
        data: { username: username as string, passwordHash, role: role!, departmentId },
      });
    } catch (err) {
      // Usernames are unique in the schema, deactivated accounts included.
      if (isUniqueViolation(err)) {
        throw new ApiException(HttpStatus.CONFLICT, ApiErrorCode.ALREADY_EXISTS, 'This username is already used');
      }
      throw err;
    }
  }

  /**
   * PATCH /admin/staff/:username `{ role?, departmentId? }`.
   * - Demoting the last active admin: 409 LAST_ADMIN (US-ADMIN-02 2.7).
   * - A staff member who owns open requests cannot leave the staff role or change
   *   department: the requests would be held by someone outside their department.
   *   409 HAS_OPEN_REQUESTS with the list, as for deactivation (D-ADMIN-2).
   * - A changed role or department revokes the refresh tokens: the access token
   *   carries both, so the person logs in again within 15 minutes with the new ones.
   */
  async update(username: string, body: unknown): Promise<User> {
    const errors = new FieldErrors();
    const roleGiven = bodyField(body, 'role') !== undefined;
    const departmentGiven = bodyField(body, 'departmentId') !== undefined;
    const newRole = roleGiven ? this.parseRole(bodyField(body, 'role'), errors) : null;
    errors.throwIfAny();

    const { user, changed } = await serializable(this.prisma, async (tx) => {
      const user = await tx.user.findUnique({ where: { username } });
      if (!user) throw userNotFound();
      const role = newRole ?? (user.role as UserRole);
      const departmentId = await this.parseDepartment(
        role,
        departmentGiven ? bodyField(body, 'departmentId') : role === UserRole.STAFF ? user.departmentId : null,
        errors,
        tx,
      );
      errors.throwIfAny();
      const changed = role !== user.role || departmentId !== user.departmentId;
      if (!changed) return { user, changed };

      if (user.role === UserRole.ADMIN && role !== UserRole.ADMIN) await this.assertNotLastAdmin(tx);
      await this.assertOwnsNoOpenRequests(tx, user.id);
      return { user: await tx.user.update({ where: { id: user.id }, data: { role, departmentId } }), changed };
    });
    if (changed) await this.auth.revokeAll(user.id);
    return user;
  }

  /**
   * POST /admin/staff/:username/deactivate (US-ADMIN-02 2.4, 2.5, 2.7). The person
   * can no longer log in or refresh; the refresh tokens are revoked. An access
   * token already issued still works until it expires (at most 15 minutes,
   * D-AUTH-1); see the PR notes.
   */
  async deactivate(username: string): Promise<User> {
    const user = await serializable(this.prisma, async (tx) => {
      const user = await tx.user.findUnique({ where: { username } });
      if (!user) throw userNotFound();
      if (!user.isActive) return user;
      if (user.role === UserRole.ADMIN) await this.assertNotLastAdmin(tx);
      await this.assertOwnsNoOpenRequests(tx, user.id);
      return tx.user.update({ where: { id: user.id }, data: { isActive: false } });
    });
    await this.auth.revokeAll(user.id);
    return user;
  }

  /** POST /admin/staff/:username/password `{ password }` (US-ADMIN-02 2.6). Ends every session of the account. */
  async setPassword(username: string, body: unknown): Promise<void> {
    const errors = new FieldErrors();
    const password = this.parsePassword(bodyField(body, 'password'), errors);
    errors.throwIfAny();
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user) throw userNotFound();
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: await this.passwords.hash(password!) } });
    await this.auth.revokeAll(user.id);
  }

  private async assertNotLastAdmin(tx: Prisma.TransactionClient): Promise<void> {
    const admins = await tx.user.count({ where: { role: UserRole.ADMIN, isActive: true } });
    if (admins <= 1) throw lastAdmin();
  }

  private async assertOwnsNoOpenRequests(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    const open = await tx.request.findMany({
      where: { assignedStaffId: userId, status: { in: OWNED_OPEN } },
      select: { id: true, status: true, room: { select: { roomNumber: true } } },
      orderBy: { createdAt: 'asc' },
    });
    if (open.length > 0) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ApiErrorCode.HAS_OPEN_REQUESTS,
        'The account still holds open requests; a manager must reassign or cancel them first',
        { openRequests: open.map(openRequestJson) },
      );
    }
  }

  private parsePassword(value: unknown, errors: FieldErrors): string | null {
    if (typeof value !== 'string' || value.length === 0) {
      errors.add('password', FieldErrorCode.REQUIRED);
      return null;
    }
    if (value.length > MAX_PASSWORD_LENGTH) {
      errors.add('password', FieldErrorCode.TOO_LONG);
      return null;
    }
    return value;
  }

  /** The uppercase UserRole value (decision of Güney). */
  private parseRole(value: unknown, errors: FieldErrors): UserRole | null {
    if (value === undefined || value === null || value === '') {
      errors.add('role', FieldErrorCode.REQUIRED);
      return null;
    }
    if (!(Object.values(UserRole) as unknown[]).includes(value)) {
      errors.add('role', FieldErrorCode.INVALID);
      return null;
    }
    return value as UserRole;
  }

  /**
   * A department is required for STAFF and not allowed for MANAGER and ADMIN
   * (hotel-administration.md section 1, US-ADMIN-02 2.3). A department for a
   * manager is refused instead of silently dropped, so the admin sees the mistake.
   */
  private async parseDepartment(
    role: UserRole | null,
    value: unknown,
    errors: FieldErrors,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<string | null> {
    const given = value !== undefined && value !== null && value !== '';
    if (role !== UserRole.STAFF) {
      if (given) errors.add('departmentId', FieldErrorCode.INVALID);
      return null;
    }
    if (!given) {
      errors.add('departmentId', FieldErrorCode.REQUIRED);
      return null;
    }
    const department = isUuid(value) ? await db.department.findUnique({ where: { id: value } }) : null;
    if (!department) {
      errors.add('departmentId', FieldErrorCode.UNKNOWN_DEPARTMENT);
      return null;
    }
    return department.id;
  }
}
