import { Injectable, Logger, MessageEvent } from '@nestjs/common';
import type { Request } from '@prisma/client';
import { RealtimeEvent } from '@qrest/shared';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { REQUEST_INCLUDE, staffRequestJson } from '../requests/request-json';
import { departmentRoom, MANAGERS_ROOM, RealtimeGateway } from './realtime.gateway';

/** One guest event, before it is narrowed to the streams of its room. */
interface GuestUpdate {
  roomId: string;
  payload: { id: string; status: string };
}

/**
 * Keep-alive event on the SSE streams. A proxy (Render's included) may
 * close an HTTP response that sends nothing for a while; a guest waits for
 * minutes between two status changes. The web app listens only to
 * `request.updated`, so this event is ignored by it.
 */
const KEEP_ALIVE_MS = 25_000;
const KEEP_ALIVE_EVENT = 'keep-alive';

/**
 * The one place other modules call to announce a change (components.md 2 and 4,
 * D-RT-4). Callers pass the whole Request, never a ready-made payload;
 * RealtimeService chooses the receivers and builds the payload for each kind of
 * receiver itself.
 *
 * Staff side: Socket.IO rooms `department:<id>` and `managers` (RealtimeGateway).
 * Guest side: the SSE streams of the request's room (`roomStream`).
 *
 * The publish methods return at once. The routing read and the sending happen
 * afterwards and never throw into the caller: the change is already committed,
 * and an event only announces it (a lost event costs a client one refresh,
 * US-RT-03). Failures are logged.
 *
 * One API instance (components.md 3: the Redis adapter is not active): the guest
 * streams live in this process, and Socket.IO reaches only the sockets of this
 * process. A second instance needs the Redis adapter and a shared guest channel.
 */
@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly guestUpdates = new Subject<GuestUpdate>();

  constructor(
    private readonly gateway: RealtimeGateway,
    private readonly prisma: PrismaService,
  ) {}

  /** `request.created { request }` (the staff view) to the department of the request and to managers. */
  publishRequestCreated(request: Request): void {
    this.deliver(RealtimeEvent.REQUEST_CREATED, request.id, async () => {
      const full = await this.prisma.request.findUnique({ where: { id: request.id }, include: REQUEST_INCLUDE });
      if (!full) return;
      // A request is never breached at creation: the smallest target is one minute.
      const payload = { request: staffRequestJson(full, false) };
      this.gateway.emitToRooms([departmentRoom(full.category.departmentId), MANAGERS_ROOM], RealtimeEvent.REQUEST_CREATED, payload);
    });
  }

  /**
   * `request.updated { id, status, assignedStaffId }` to the department and to
   * managers; `{ id, status }` to the SSE streams of the request's room.
   * `previousDepartmentId` is set only after a category change (US-AI-02 2.3), so
   * the old department also learns that the request left its queue.
   */
  publishRequestUpdated(request: Request, previousDepartmentId: string | null = null): void {
    // The guest event needs no read, so it leaves first.
    this.guestUpdates.next({ roomId: request.roomId, payload: { id: request.id, status: request.status } });

    this.deliver(RealtimeEvent.REQUEST_UPDATED, request.id, async () => {
      const category = await this.prisma.category.findUnique({
        where: { id: request.categoryId },
        select: { departmentId: true },
      });
      if (!category) return;
      const rooms = [departmentRoom(category.departmentId), MANAGERS_ROOM];
      if (previousDepartmentId && previousDepartmentId !== category.departmentId) {
        rooms.push(departmentRoom(previousDepartmentId));
      }
      const payload = { id: request.id, status: request.status, assignedStaffId: request.assignedStaffId };
      this.gateway.emitToRooms(rooms, RealtimeEvent.REQUEST_UPDATED, payload);
    });
  }

  /** `sla.breached { id, roomNumber, categoryId }` to managers (US-RT-06). */
  publishSlaBreached(request: Request): void {
    this.deliver(RealtimeEvent.SLA_BREACHED, request.id, async () => {
      const room = await this.prisma.room.findUnique({ where: { id: request.roomId }, select: { roomNumber: true } });
      if (!room) return;
      const payload = { id: request.id, roomNumber: room.roomNumber, categoryId: request.categoryId };
      this.gateway.emitToRooms([MANAGERS_ROOM], RealtimeEvent.SLA_BREACHED, payload);
    });
  }

  /**
   * The SSE stream of one room (GET /g/:qrToken/stream, US-RT-04): every status
   * change of a request of this room, as `request.updated { id, status }`, and
   * nothing of another room (4.2). The guest's screen shows only the request it
   * follows and ignores the others. The stream holds no history: the guest app
   * reads the request with GET first, then listens.
   */
  roomStream(roomId: string): Observable<MessageEvent> {
    const updates = this.guestUpdates.pipe(
      filter((update) => update.roomId === roomId),
      map((update): MessageEvent => ({ type: RealtimeEvent.REQUEST_UPDATED, data: update.payload })),
    );
    const keepAlive = interval(KEEP_ALIVE_MS).pipe(map((): MessageEvent => ({ type: KEEP_ALIVE_EVENT, data: {} })));
    return merge(updates, keepAlive);
  }

  private deliver(event: string, requestId: string, send: () => Promise<void>): void {
    send().catch((err: unknown) => this.logger.error(`${event} for request ${requestId} not sent: ${String(err)}`));
  }
}
