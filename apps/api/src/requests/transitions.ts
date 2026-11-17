import { RequestStatus } from '@qrest/shared';

/**
 * Who may make a change, as the cells of the transition table name them
 * (backend-request-lifecycle.md section 3):
 * - STAFF_OF_DEPARTMENT: a staff member of the request's department (claim);
 * - OWNER: the staff member the request is assigned to;
 * - MANAGER: a manager or an admin ("Manager includes the admin role");
 * - GUEST: a holder of the room's QR token.
 */
export type CellActor = 'STAFF_OF_DEPARTMENT' | 'OWNER' | 'MANAGER' | 'GUEST';

/**
 * The transition table, as data. A missing cell is a forbidden change (HTTP 409).
 * Plain data with no database or HTTP, so the whole table can be read in one
 * place and checked against the requirement line by line.
 */
export const TRANSITIONS: Readonly<Record<RequestStatus, Partial<Record<RequestStatus, readonly CellActor[]>>>> = {
  CREATED: { ASSIGNED: ['STAFF_OF_DEPARTMENT', 'MANAGER'], CANCELLED: ['GUEST', 'MANAGER'] },
  ASSIGNED: { CREATED: ['OWNER'], IN_PROGRESS: ['OWNER'], CANCELLED: ['GUEST', 'MANAGER'] },
  IN_PROGRESS: { DONE: ['OWNER'], CANCELLED: ['MANAGER'] },
  DONE: { RATED: ['GUEST'] },
  RATED: {},
  CANCELLED: {},
};

/** The actors of a cell, or null when the change is not in the table. */
export function cellActors(from: RequestStatus, to: RequestStatus): readonly CellActor[] | null {
  return TRANSITIONS[from][to] ?? null;
}

/** States in which a request is still open: in the staff queue, can breach its SLA, can change priority. */
export const OPEN_STATUSES: readonly RequestStatus[] = [
  RequestStatus.CREATED,
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
];
