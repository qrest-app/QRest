/**
 * The open requests a 409 HAS_OPEN_REQUESTS names (D-ADMIN-2), as openRequestJson in
 * apps/api/src/admin/admin-json.ts sends them: `{ id, status, room }`. Shown as
 * "Room 101 (In progress), Room 102 (Assigned)" so the admin knows which rooms to look at.
 */
import { ApiErrorCode } from '@qrest/shared';
import { ApiError } from '../errors';
import type { Translate } from '../i18n';
import type { OpenRequestRef } from '../types';

/** The `openRequests` of a 409 HAS_OPEN_REQUESTS answer, or null for any other error. */
export function openRequestsOf(error: unknown): OpenRequestRef[] | null {
  if (!(error instanceof ApiError) || error.code !== ApiErrorCode.HAS_OPEN_REQUESTS) return null;
  const list = (error.body as { openRequests?: OpenRequestRef[] } | undefined)?.openRequests;
  return Array.isArray(list) ? list : [];
}

/** "Room 101 (In progress), Room 102 (Assigned)"; the request id when a room is missing. */
export function describeOpenRequests(refs: OpenRequestRef[], t: Translate): string {
  return refs
    .map((r) => {
      const room = r.room ? t('queue.roomNumber', { room: r.room }) : r.id;
      const status = r.status ? t(`status.${r.status}`) : '';
      return status ? `${room} (${status})` : room;
    })
    .join(', ');
}
