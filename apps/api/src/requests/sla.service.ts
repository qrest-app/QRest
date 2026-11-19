import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RequestStatus } from '@qrest/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { OPEN_STATUSES } from './transitions';

/** components.md 5.2: every 30 s, within the 60 s limit of D-RT-3. */
const CHECK_INTERVAL_MS = 30_000;

/**
 * The SLA breach rule and the periodic alert (US-LC-11, US-RT-06; components.md 5.2).
 *
 * isBreached is the only place the rule exists: GET /requests/:id, the periodic
 * check and the dashboard all call it, so they can never disagree.
 */
@Injectable()
export class SlaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SlaService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /**
   * Breached when the resolution time is longer than the request's own stored
   * target (D-ADMIN-3). The clock starts at createdAt and stops at DONE:
   * - open: now - createdAt > target;
   * - DONE or RATED: completedAt - createdAt > target;
   * - CANCELLED: never.
   * Strictly greater: 31 minutes against 30 is a breach, exactly 30 is not.
   */
  isBreached(
    request: { status: string; createdAt: Date; completedAt: Date | null; slaTargetMinutes: number },
    now: Date,
  ): boolean {
    let end: Date | null;
    if (OPEN_STATUSES.includes(request.status as RequestStatus)) end = now;
    else if (request.status === RequestStatus.DONE || request.status === RequestStatus.RATED) end = request.completedAt;
    else return false;
    if (!end) return false;
    return end.getTime() - request.createdAt.getTime() > request.slaTargetMinutes * 60_000;
  }

  /**
   * Marks newly breached open requests and announces each one once (`sla.breached`).
   * SlaService writes only `slaAlertedAt` (components.md 2).
   */
  async checkBreaches(now = new Date()): Promise<void> {
    const candidates = await this.prisma.request.findMany({
      where: { status: { in: [...OPEN_STATUSES] }, slaAlertedAt: null },
    });
    for (const request of candidates.filter((r) => this.isBreached(r, now))) {
      // Set only while still empty: if a second API instance runs the same check,
      // only one of them gets count 1 and sends the alert.
      const { count } = await this.prisma.request.updateMany({
        where: { id: request.id, slaAlertedAt: null },
        data: { slaAlertedAt: now },
      });
      if (count === 1) this.realtime.publishSlaBreached({ ...request, slaAlertedAt: now });
    }
  }

  /**
   * A plain timer, no scheduling package (components.md 5.3). unref(): the timer
   * alone never keeps the process alive. A check that is still running is not
   * started twice; a failed check is logged and the next one runs as usual.
   */
  onModuleInit(): void {
    this.timer = setInterval(() => {
      if (this.running) return;
      this.running = true;
      this.checkBreaches()
        .catch((err: unknown) => this.logger.error(`checkBreaches failed: ${String(err)}`))
        .finally(() => (this.running = false));
    }, CHECK_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
