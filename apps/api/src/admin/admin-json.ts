import type { Category, Room, User } from '@prisma/client';

/*
 * Answers of the admin routes. Each lists its fields one by one (an allow list),
 * never `...entity`: a field added to the schema later, such as a secret, does
 * not appear in an answer by accident. In particular User.passwordHash is never
 * sent (US-AUTH-05 5.2).
 */

export function roomJson(room: Room) {
  return { id: room.id, roomNumber: room.roomNumber, isActive: room.isActive };
}

export function userJson(user: User) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    departmentId: user.departmentId,
    isActive: user.isActive,
  };
}

export function categoryJson(category: Category) {
  return {
    id: category.id,
    nameTR: category.nameTR,
    nameEN: category.nameEN,
    departmentId: category.departmentId,
    slaTargetMinutes: category.slaTargetMinutes,
    isActive: category.isActive,
  };
}

/** One request in the `openRequests` list of a 409 HAS_OPEN_REQUESTS (D-ADMIN-2). */
export function openRequestJson(request: { id: string; status: string; room: { roomNumber: string } }) {
  return { id: request.id, status: request.status, room: request.room.roomNumber };
}
