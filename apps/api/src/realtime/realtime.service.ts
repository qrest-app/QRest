import { Injectable } from '@nestjs/common';
import type { Request } from '@prisma/client';

/**
 * The one place other modules call to announce a change (components.md 2 and 4,
 * D-RT-4). Callers pass the whole Request, never a ready-made payload;
 * RealtimeService chooses the receivers and builds the payload itself.
 *
 * WBS 5.3 (this step): the three publish methods exist and do nothing, so
 * RequestsService, RequestLifecycleService and SlaService can already call them at
 * the right places. WBS 5.4 fills them (Socket.IO rooms `department:<id>` and
 * `managers`, the guest SSE stream) and adds roomStream; the callers do not
 * change then. The dependencies (RealtimeGateway, PrismaService) are injected
 * together with that code.
 */
@Injectable()
export class RealtimeService {
  /** `request.created { request }` to the department of the request and to managers. */
  publishRequestCreated(_request: Request): void {
    // No-op until WBS 5.4.
  }

  /**
   * `request.updated { id, status, assignedStaffId }` to the department and to
   * managers; `{ id, status }` to the SSE streams of the request's room.
   * `previousDepartmentId` is set only after a category change (US-AI-02 2.3), so
   * the old department also learns that the request left its queue.
   */
  publishRequestUpdated(_request: Request, _previousDepartmentId: string | null = null): void {
    // No-op until WBS 5.4.
  }

  /** `sla.breached { id, roomNumber, categoryId }` to managers (US-RT-06). */
  publishSlaBreached(_request: Request): void {
    // No-op until WBS 5.4.
  }
}
