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
  assignedStaff: { select: { id: true, username: true } },
  suggestedStaff: { select: { id: true, username: true } },
} as const satisfies Prisma.RequestInclude;

export type RequestWithRelations = Prisma.RequestGetPayload<{ include: typeof REQUEST_INCLUDE }>;

/**
 * A request as a guest sees it (create, list, read, cancel, rate).
 *
 * Field names follow the tests where the design fixes none: `room` (the room
 * number, text as in the schema), `suggestion.category` and `suggestion.priority` (US-LC-01 1.2),
 * `photoUrl` (US-FORM-03 3.1), `rating` as the score (US-LC-08 8.1).
 *
 * Left out on purpose: who holds the request (the guest SSE stream leaves it out
 * for the same reason, components.md 4), the suggested staff member, the
 * idempotency key and the storage key of the photo.
 */
export function guestRequestJson(request: RequestWithRelations, qrToken: string) {
  return {
    id: request.id,
    room: request.room.roomNumber,
    status: request.status,
    categoryId: request.categoryId,
    description: request.description,
    priority: request.priority,
    suggestion: {
      category: request.suggestedCategoryId,
      priority: request.suggestedPriority,
    },
    createdAt: request.createdAt,
    startedAt: request.startedAt,
    completedAt: request.completedAt,
    cancelledAt: request.cancelledAt,
    // A link to the API photo route, never to the bucket (D-FORM-2).
    photoUrl: request.imageObjectKey ? `/g/${qrToken}/requests/${request.id}/photo` : null,
    rating: request.rating?.score ?? null,
  };
}

/**
 * A request as staff, managers and admins see it.
 *
 * Fields that follow tests: `assignee` as the username (US-LC-02), `category` as
 * the English category name (US-ADMIN-03 3.3), `targetMinutes` for the stored SLA
 * target (US-ADMIN-03 3.4), `slaBreached` (US-LC-11), `metrics` in milliseconds
 * (US-LC-10 10.2). `metrics` reads the timestamp copies on the row, which
 * components.md 5.1 keeps equal to RequestHistory for exactly this kind of read.
 */
export function staffRequestJson(request: RequestWithRelations, slaBreached: boolean) {
  const since = (t: Date | null) => (t ? t.getTime() - request.createdAt.getTime() : null);
  return {
    id: request.id,
    room: request.room.roomNumber,
    status: request.status,
    categoryId: request.categoryId,
    category: request.category.nameEN,
    categoryNames: { tr: request.category.nameTR, en: request.category.nameEN },
    departmentId: request.category.departmentId,
    description: request.description,
    priority: request.priority,
    targetMinutes: request.slaTargetMinutes,
    assignee: request.assignedStaff?.username ?? null,
    assigneeId: request.assignedStaffId,
    suggestion: {
      category: request.suggestedCategoryId,
      priority: request.suggestedPriority,
      staff: request.suggestedStaff?.username ?? null,
      source: request.triageSource,
    },
    // US-AI-02 2.2: marked for the manager when the AI suggests another category.
    suggestedCategoryDiffers: request.suggestedCategoryId !== null && request.suggestedCategoryId !== request.categoryId,
    createdAt: request.createdAt,
    firstAssignedAt: request.firstAssignedAt,
    startedAt: request.startedAt,
    completedAt: request.completedAt,
    cancelledAt: request.cancelledAt,
    slaBreached,
    metrics: { firstResponseMs: since(request.firstAssignedAt), resolutionMs: since(request.completedAt) },
    photoUrl: request.imageObjectKey ? `/requests/${request.id}/photo` : null,
    rating: request.rating?.score ?? null,
    ratingComment: request.rating?.comment ?? null,
  };
}

/**
 * One RequestHistory record as `GET /requests/:id/history` returns it
 * (US-LC-05, US-LC-10). Field names follow the tests where the design fixes none:
 * `previousState`, `newState`, `at`, `previousOwner` and `newOwner` (usernames).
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
    actorId: record.actorUserId,
    actor: name(record.actorUserId),
    previousState: record.oldStatus,
    newState: record.newStatus,
    previousOwnerId: record.oldAssignedStaffId,
    newOwnerId: record.newAssignedStaffId,
    previousOwner: name(record.oldAssignedStaffId),
    newOwner: name(record.newAssignedStaffId),
    previousCategoryId: record.oldCategoryId,
    newCategoryId: record.newCategoryId,
    previousPriority: record.oldPriority,
    newPriority: record.newPriority,
  };
}
