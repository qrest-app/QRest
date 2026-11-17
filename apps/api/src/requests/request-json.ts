import type { Rating, Request, Room } from '@prisma/client';
import { roomNumberJson } from '../common/room-number';

/** A Request with what its JSON views need. */
export type RequestWithRelations = Request & { room: Room; rating: Rating | null };

/** Prisma `include` that loads RequestWithRelations. */
export const REQUEST_INCLUDE = { room: true, rating: true } as const;

/**
 * A request as a guest sees it (create, list, read, cancel, rate).
 *
 * Field names follow the tests where the design fixes none: `room` as a number
 * (US-QR-02), `suggestion.category` and `suggestion.priority` (US-LC-01 1.2),
 * `photoUrl` (US-FORM-03 3.1), `rating` as the score (US-LC-08 8.1).
 *
 * Left out on purpose: who holds the request (`assignedStaffId`; the guest SSE
 * stream leaves it out for the same reason, components.md 4), the suggested
 * staff member, the idempotency key and the storage key of the photo.
 */
export function guestRequestJson(request: RequestWithRelations, qrToken: string) {
  return {
    id: request.id,
    room: roomNumberJson(request.room.roomNumber),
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
