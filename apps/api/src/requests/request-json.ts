import type { Prisma } from '@prisma/client';

/**
 * Prisma `include` for every request answer (guest and staff views). One shape
 * for both, so every service method returns the same type; the guest view simply
 * leaves fields out.
 */
export const REQUEST_INCLUDE = {
  room: true,
  rating: true,
  category: true,
  suggestedCategory: { select: { nameEN: true } },
  assignedStaff: { select: { id: true, username: true } },
  suggestedStaff: { select: { id: true, username: true } },
  // The last assignment (claim or reassign) for `assignedAt` (Güney, PR #11). Only
  // those two records set newAssignedStaffId, so no schema change is needed.
  history: {
    where: { newAssignedStaffId: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { createdAt: true },
  },
} as const satisfies Prisma.RequestInclude;

export type RequestWithRelations = Prisma.RequestGetPayload<{ include: typeof REQUEST_INCLUDE }>;

/*
 * Rule for every response (decision of Güney, components.md section 4): the id
 * fields of the entity, named as in schema.prisma, plus a readable key where a
 * test or a screen needs one:
 *   category  = Category.nameEN (never the department)
 *   assignee  = User.username of assignedStaffId
 *   room      = Room.roomNumber (text)
 * Other names that a test asserts and the design does not fix are kept as the
 * test names them (`photoUrl`, `rating`, `slaBreached`, `metrics`, `targetMinutes`,
 * history `previousState`/`newState`/`at`/`previousOwner`/`newOwner`).
 */

/** Fields both views share. */
function commonJson(request: RequestWithRelations) {
  return {
    id: request.id,
    roomId: request.roomId,
    room: request.room.roomNumber,
    status: request.status,
    categoryId: request.categoryId,
    category: request.category.nameEN,
    description: request.description,
    priority: request.priority,
    suggestedCategoryId: request.suggestedCategoryId,
    // US-LC-01 1.2 reads suggestion.category and suggestion.priority.
    suggestion: {
      category: request.suggestedCategory?.nameEN ?? null,
      priority: request.suggestedPriority,
    },
    // US-AI-02 2.2: the guest's category is kept and marked when the AI suggests another.
    suggestedCategoryDiffers: request.suggestedCategoryId !== null && request.suggestedCategoryId !== request.categoryId,
    createdAt: request.createdAt,
    startedAt: request.startedAt,
    completedAt: request.completedAt,
    cancelledAt: request.cancelledAt,
    rating: request.rating?.score ?? null,
  };
}

/**
 * A request as a guest sees it (create, list, read, cancel, rate).
 *
 * Left out on purpose: who holds the request (assignedStaffId, assignee; the guest
 * SSE stream leaves it out for the same reason, components.md 4), the suggested
 * staff member, the idempotency key and the storage key of the photo.
 */
export function guestRequestJson(request: RequestWithRelations, qrToken: string) {
  return {
    ...commonJson(request),
    // A link to the API photo route, never to the bucket (D-FORM-2).
    photoUrl: request.imageObjectKey ? `/g/${qrToken}/requests/${request.id}/photo` : null,
  };
}

/**
 * A request as staff, managers and admins see it.
 *
 * `departmentId` and `assignedAt` were added for the staff screens (Güney, PR #11).
 * `metrics` (US-LC-10 10.2) reads the timestamp copies on the row, which
 * components.md 5.1 keeps equal to RequestHistory for exactly this kind of read.
 * `targetMinutes` (US-ADMIN-03 3.4) is the stored slaTargetMinutes.
 */
export function staffRequestJson(request: RequestWithRelations, slaBreached: boolean) {
  const since = (t: Date | null) => (t ? t.getTime() - request.createdAt.getTime() : null);
  const common = commonJson(request);
  return {
    ...common,
    // Department of the request's category (Güney, PR #11): the queue groups by it.
    departmentId: request.category.departmentId,
    assignedStaffId: request.assignedStaffId,
    assignee: request.assignedStaff?.username ?? null,
    // Time of the last assignment, from RequestHistory ("Claimed by X at 14:49",
    // mockup 05). null while nobody holds the request (never claimed, or released).
    assignedAt: request.assignedStaffId ? (request.history[0]?.createdAt ?? null) : null,
    suggestedStaffId: request.suggestedStaffId,
    suggestion: { ...common.suggestion, staff: request.suggestedStaff?.username ?? null },
    triageSource: request.triageSource,
    slaTargetMinutes: request.slaTargetMinutes,
    targetMinutes: request.slaTargetMinutes,
    firstAssignedAt: request.firstAssignedAt,
    slaAlertedAt: request.slaAlertedAt,
    slaBreached,
    metrics: { firstResponseMs: since(request.firstAssignedAt), resolutionMs: since(request.completedAt) },
    photoUrl: request.imageObjectKey ? `/requests/${request.id}/photo` : null,
    ratingComment: request.rating?.comment ?? null,
  };
}

/**
 * One RequestHistory record as `GET /requests/:id/history` returns it
 * (US-LC-05, US-LC-10): the fields of the entity as in schema.prisma, with the
 * test's names for status and time (`previousState`, `newState`, `at`) and the
 * usernames as readable keys (`actor`, `previousOwner`, `newOwner`).
 * Every record is returned, the creation record (`previousState` null) included
 * (components.md 5.1). A record that changes no status (reassign, category,
 * priority) has `previousState` and `newState` null.
 */
export function historyRecordJson(
  record: {
    id: string;
    actorType: string;
    actorUserId: string | null;
    oldStatus: string | null;
    newStatus: string | null;
    oldAssignedStaffId: string | null;
    newAssignedStaffId: string | null;
    oldCategoryId: string | null;
    newCategoryId: string | null;
    oldPriority: string | null;
    newPriority: string | null;
    createdAt: Date;
  },
  usernames: Map<string, string>,
) {
  const name = (id: string | null) => (id ? (usernames.get(id) ?? null) : null);
  return {
    id: record.id,
    at: record.createdAt,
    actorType: record.actorType,
    actorUserId: record.actorUserId,
    actor: name(record.actorUserId),
    previousState: record.oldStatus,
    newState: record.newStatus,
    oldAssignedStaffId: record.oldAssignedStaffId,
    newAssignedStaffId: record.newAssignedStaffId,
    previousOwner: name(record.oldAssignedStaffId),
    newOwner: name(record.newAssignedStaffId),
    oldCategoryId: record.oldCategoryId,
    newCategoryId: record.newCategoryId,
    oldPriority: record.oldPriority,
    newPriority: record.newPriority,
  };
}
