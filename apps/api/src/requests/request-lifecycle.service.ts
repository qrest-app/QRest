import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma, Room } from '@prisma/client';
import { ActorType, ApiErrorCode, FieldErrorCode, RequestPriority, RequestStatus, UserRole } from '@qrest/shared';
import type { AuthUser } from '../auth/auth-user';
import { ApiException } from '../common/api-exception';
import { isUuid } from '../common/uuid';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { REQUEST_INCLUDE, RequestWithRelations } from './request-json';
import { isVisibleToGuest } from './requests.service';
import { CellActor, cellActors, OPEN_STATUSES } from './transitions';

/** A logged-in user or a guest with a room token. */
export type Caller = { user: AuthUser } | { room: Room };

/** One change of a request, as the methods below describe it to `commit`. */
interface Change {
  /** Status after the change; the same as before for a change that is not a transition (D-5, D-AI-5). */
  to: RequestStatus;
  data: Prisma.RequestUncheckedUpdateManyInput;
  history: Omit<Prisma.RequestHistoryUncheckedCreateInput, 'requestId' | 'actorType' | 'actorUserId' | 'createdAt'>;
  /** Further values that must still be on the row (compare-and-set), besides status and assignee. */
  expect?: Prisma.RequestWhereInput;
  rating?: { score: number; comment: string | null };
  previousDepartmentId?: string | null;
}

const MAX_COMMENT_LENGTH = 500;

const invalidTransition = () =>
  new ApiException(HttpStatus.CONFLICT, ApiErrorCode.INVALID_TRANSITION, 'The request is not in a state that allows this change');
const notFound = () => new ApiException(HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND, 'Request not found');
const fieldError = (field: string, reason: FieldErrorCode) =>
  new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, `${field} is not valid`, { errors: { [field]: reason } });

/**
 * After creation, the only class that changes a request's status, assignee,
 * category and priority, and the only writer of RequestHistory
 * (components.md 2 and 5.1; backend-request-lifecycle.md).
 *
 * Every change runs the same checks, in this order, so the answer does not
 * depend on which route was used:
 *   1. scope: the guest's room and 24-hour window, or the staff member's department
 *      (403). First, so nobody learns the state of a request that is not theirs.
 *   2. the transition table (409).
 *   3. the actor of the table cell: owner, guest, manager (403).
 *   4. the write: UPDATE ... WHERE status and assignee are still what step 1 read
 *      (compare-and-set). When another change came first, no row matches and the
 *      answer is 409; that is how two claims at the same moment give one 200 and
 *      one 409 (US-LC-02 2.3) without a lock.
 * The update, the history record (and the rating) share one transaction and one
 * clock value.
 */
@Injectable()
export class RequestLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** POST /requests/:id/transition: any change of the table, by the route's caller. */
  transition(user: AuthUser, id: string, status: unknown, staffId?: unknown): Promise<RequestWithRelations> {
    // Object.values, not `in`: `'toString' in RequestStatus` is true (inherited).
    if (!(Object.values(RequestStatus) as unknown[]).includes(status)) throw fieldError('status', FieldErrorCode.INVALID);
    switch (status as RequestStatus) {
      case RequestStatus.ASSIGNED:
        // Staff claim; a manager assigns to a staff member (components.md 5.3).
        return user.role === UserRole.STAFF ? this.claim(user, id) : this.assign(user, id, staffId);
      case RequestStatus.CREATED:
        return this.release(user, id);
      case RequestStatus.IN_PROGRESS:
        return this.start(user, id);
      case RequestStatus.DONE:
        return this.complete(user, id);
      case RequestStatus.CANCELLED:
        return this.cancel(user, id);
      default:
        // RATED: only a guest may rate; the checks answer 409 or 403.
        return this.change({ user }, id, RequestStatus.RATED, () => {
          throw invalidTransition();
        });
    }
  }

  claim(user: AuthUser, id: string) {
    return this.change({ user }, id, RequestStatus.ASSIGNED, (request, now) => ({
      // firstAssignedAt only while empty: a release and a second claim keep the
      // first claim time (US-LC-10 10.2).
      data: { assignedStaffId: user.sub, firstAssignedAt: request.firstAssignedAt ?? now },
      history: { oldAssignedStaffId: null, newAssignedStaffId: user.sub },
    }));
  }

  release(user: AuthUser, id: string) {
    return this.change({ user }, id, RequestStatus.CREATED, (request) => ({
      data: { assignedStaffId: null },
      history: { oldAssignedStaffId: request.assignedStaffId, newAssignedStaffId: null },
    }));
  }

  start(user: AuthUser, id: string) {
    return this.change({ user }, id, RequestStatus.IN_PROGRESS, (_r, now) => ({ data: { startedAt: now } }));
  }

  complete(user: AuthUser, id: string) {
    return this.change({ user }, id, RequestStatus.DONE, (_r, now) => ({ data: { completedAt: now } }));
  }

  cancel(user: AuthUser, id: string) {
    return this.change({ user }, id, RequestStatus.CANCELLED, (_r, now) => ({ data: { cancelledAt: now } }));
  }

  cancelByGuest(room: Room, id: string) {
    return this.change({ room }, id, RequestStatus.CANCELLED, (_r, now) => ({ data: { cancelledAt: now } }));
  }

  /**
   * DONE -> RATED with a score 1 to 5 and an optional comment (US-LC-08). The body
   * is checked first (400). Body fields `score` and `comment`, the names of
   * backend-services.puml and Rating (decision of Güney: names come from the design).
   */
  rate(room: Room, id: string, score: unknown, comment: unknown) {
    if (typeof score !== 'number' || !Number.isInteger(score) || score < 1 || score > 5) {
      throw fieldError('score', FieldErrorCode.INVALID);
    }
    if (comment !== undefined && comment !== null && (typeof comment !== 'string' || comment.length > MAX_COMMENT_LENGTH)) {
      throw fieldError('comment', FieldErrorCode.INVALID);
    }
    const text = typeof comment === 'string' && comment.trim() !== '' ? comment : null;
    // The 24-hour rating window (D-6) is the guest visibility window (scope check).
    return this.change({ room }, id, RequestStatus.RATED, () => ({ data: {}, rating: { score, comment: text } }));
  }

  /**
   * POST /requests/:id/reassign (US-LC-05, D-5). CREATED: the manager assigns it
   * (table cell CREATED -> ASSIGNED). ASSIGNED: the owner changes and the status
   * stays; the history record has the old and the new owner and no status.
   * The new staff member must be in the request's department (403).
   */
  async reassign(user: AuthUser, id: string, staffId: unknown): Promise<RequestWithRelations> {
    const request = await this.load(id);
    if (request.status === RequestStatus.CREATED) return this.assign(user, id, staffId);
    if (request.status !== RequestStatus.ASSIGNED) throw invalidTransition();
    const staff = await this.staffOfDepartment(staffId, request.category.departmentId);
    if (staff === request.assignedStaffId) return request; // nothing to change
    return this.commit({ user }, request, new Date(), {
      to: RequestStatus.ASSIGNED,
      data: { assignedStaffId: staff },
      history: { oldAssignedStaffId: request.assignedStaffId, newAssignedStaffId: staff },
    });
  }

  /** PATCH /requests/:id/category: only in CREATED (D-AI-5); the request moves to the new department's queue (US-AI-02 2.3). */
  async changeCategory(user: AuthUser, id: string, categoryId: unknown): Promise<RequestWithRelations> {
    const request = await this.load(id);
    this.checkScope({ user }, request, new Date());
    if (request.status !== RequestStatus.CREATED) throw invalidTransition();
    const category = isUuid(categoryId)
      ? await this.prisma.category.findFirst({ where: { id: categoryId, isActive: true } })
      : null;
    if (!category) throw fieldError('categoryId', FieldErrorCode.UNKNOWN_CATEGORY);
    if (category.id === request.categoryId) return request;
    // The stored SLA target stays: it is fixed when the request is created (D-ADMIN-3).
    return this.commit({ user }, request, new Date(), {
      to: request.status,
      data: { categoryId: category.id },
      history: { oldCategoryId: request.categoryId, newCategoryId: category.id },
      expect: { categoryId: request.categoryId },
      previousDepartmentId: request.category.departmentId,
    });
  }

  /** PATCH /requests/:id/priority: staff of the department or a manager, while the request is open (US-AI-02 2.4). */
  async changePriority(user: AuthUser, id: string, priority: unknown): Promise<RequestWithRelations> {
    if (!(Object.values(RequestPriority) as unknown[]).includes(priority)) throw fieldError('priority', FieldErrorCode.INVALID);
    const request = await this.load(id);
    this.checkScope({ user }, request, new Date());
    if (!OPEN_STATUSES.includes(request.status as RequestStatus)) throw invalidTransition();
    if (priority === request.priority) return request;
    return this.commit({ user }, request, new Date(), {
      to: request.status,
      data: { priority: priority as RequestPriority },
      history: { oldPriority: request.priority, newPriority: priority as RequestPriority },
      expect: { priority: request.priority },
    });
  }

  /** A manager assigns a CREATED request (cell CREATED -> ASSIGNED, actor manager). */
  private assign(user: AuthUser, id: string, staffId: unknown) {
    return this.change({ user }, id, RequestStatus.ASSIGNED, async (request, now) => {
      const staff = await this.staffOfDepartment(staffId, request.category.departmentId);
      return {
        data: { assignedStaffId: staff, firstAssignedAt: request.firstAssignedAt ?? now },
        history: { oldAssignedStaffId: null, newAssignedStaffId: staff },
      };
    });
  }

  /** Steps 1 to 3 for a status change, then `build` gives the fields, then step 4. */
  private async change(
    caller: Caller,
    id: string,
    to: RequestStatus,
    build: (
      request: RequestWithRelations,
      now: Date,
    ) => Omit<Change, 'to' | 'history'> & { history?: Change['history'] } | Promise<Omit<Change, 'to' | 'history'> & { history?: Change['history'] }>,
  ): Promise<RequestWithRelations> {
    const now = new Date();
    const request = await this.load(id);
    this.checkScope(caller, request, now);
    this.checkCell(caller, request, to);
    const change = await build(request, now);
    return this.commit(caller, request, now, {
      ...change,
      to,
      history: { oldStatus: request.status, newStatus: to, ...change.history },
    });
  }

  private async load(id: string): Promise<RequestWithRelations> {
    if (!isUuid(id)) throw notFound();
    const request = await this.prisma.request.findUnique({ where: { id }, include: REQUEST_INCLUDE });
    if (!request) throw notFound();
    return request;
  }

  /** Step 1. Managers and admins see every department. */
  private checkScope(caller: Caller, request: RequestWithRelations, now: Date): void {
    if ('room' in caller) {
      if (request.roomId !== caller.room.id || !isVisibleToGuest(request, now)) {
        throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.REQUEST_NOT_VISIBLE, 'This request is not visible from this room');
      }
    } else if (caller.user.role === UserRole.STAFF && caller.user.departmentId !== request.category.departmentId) {
      throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.OTHER_DEPARTMENT, 'This request belongs to another department');
    }
  }

  /** Steps 2 and 3. */
  private checkCell(caller: Caller, request: RequestWithRelations, to: RequestStatus): void {
    const actors = cellActors(request.status as RequestStatus, to);
    if (!actors) throw invalidTransition();
    const callerIs = this.cellActorsOf(caller, request);
    if (actors.some((a) => callerIs.includes(a))) return;
    if (actors.includes('OWNER') && 'user' in caller && caller.user.role === UserRole.STAFF) {
      throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.NOT_REQUEST_OWNER, 'Only the staff member who holds the request may do this');
    }
    throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.ACTOR_NOT_ALLOWED, 'You may not make this change');
  }

  /** Which cell actors the caller is, for this request (its department is already checked). */
  private cellActorsOf(caller: Caller, request: RequestWithRelations): CellActor[] {
    if ('room' in caller) return ['GUEST'];
    if (caller.user.role !== UserRole.STAFF) return ['MANAGER'];
    return request.assignedStaffId === caller.user.sub ? ['STAFF_OF_DEPARTMENT', 'OWNER'] : ['STAFF_OF_DEPARTMENT'];
  }

  /** An active STAFF user of the department: 400 when unknown, 403 when of another department. */
  private async staffOfDepartment(staffId: unknown, departmentId: string): Promise<string> {
    if (staffId === undefined || staffId === null || staffId === '') throw fieldError('staffId', FieldErrorCode.REQUIRED);
    const staff = isUuid(staffId) ? await this.prisma.user.findUnique({ where: { id: staffId } }) : null;
    if (!staff || !staff.isActive || staff.role !== UserRole.STAFF) throw fieldError('staffId', FieldErrorCode.INVALID);
    if (staff.departmentId !== departmentId) {
      throw new ApiException(HttpStatus.FORBIDDEN, ApiErrorCode.OTHER_DEPARTMENT, 'The staff member belongs to another department');
    }
    return staff.id;
  }

  /** Step 4: compare-and-set update, history record (and rating) in one transaction, then the event. */
  private async commit(caller: Caller, request: RequestWithRelations, now: Date, change: Change): Promise<RequestWithRelations> {
    const actor =
      'user' in caller
        ? { actorType: caller.user.role as ActorType, actorUserId: caller.user.sub }
        : { actorType: ActorType.GUEST, actorUserId: null };

    const written = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.request.updateMany({
        where: { id: request.id, status: request.status, assignedStaffId: request.assignedStaffId, ...change.expect },
        data: { ...change.data, status: change.to },
      });
      if (count === 0) return false;
      await tx.requestHistory.create({ data: { requestId: request.id, createdAt: now, ...actor, ...change.history } });
      if (change.rating) {
        await tx.rating.create({ data: { requestId: request.id, createdAt: now, ...change.rating } });
      }
      return true;
    });
    if (!written) throw invalidTransition();

    const updated = await this.load(request.id);
    this.realtime.publishRequestUpdated(updated, change.previousDepartmentId ?? null);
    return updated;
  }
}
