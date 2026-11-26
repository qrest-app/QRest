import { randomUUID } from 'crypto';
import type { Prisma, PrismaClient, RequestPriority, RequestStatus } from '@prisma/client';

/*
 * Large demo dataset for the dashboard index (Zeynep's task 7; Issue #15 D3, B3).
 *
 * D-DASH-4: the dashboard answers within 2 seconds for a period that holds up to
 * 10,000 requests. This writes `count` finished requests with their full history,
 * spread over PERIOD (the period tests/load/dashboard.k6.js queries), so the index
 * RequestHistory(requestId, newStatus, createdAt) is checked at that size, locally
 * and on staging alike.
 *
 * - Same shape as a request driven through the API: the timestamp columns of each
 *   request equal its history records (components.md 5.1), and RATED requests
 *   have their Rating row.
 * - Reproducible: a fixed pseudo-random sequence, so two runs give the same numbers.
 * - Idempotent: every generated request has the idempotency key `seed-bulk-<n>`;
 *   if any exists the step is skipped, so running the seed again adds nothing.
 * - The demo has no room-service staff, so room-service requests are completed by
 *   the housekeeping accounts.
 */

/** Period of the generated requests; dates of tests/load/dashboard.k6.js. */
export const PERIOD = { from: '2026-07-01', to: '2026-09-30' } as const;
export const BULK_KEY_PREFIX = 'seed-bulk-';
const BATCH = 1000;
const MIN = 60 * 1000;

/** A demo category with the department whose staff handle it (not its display name). */
export interface BulkCategory {
  id: string;
  slaTargetMinutes: number;
  department: string;
}

export interface BulkContext {
  roomIds: string[];
  categories: BulkCategory[];
  /** STAFF user ids by department name. */
  staffByDepartment: Record<string, string[]>;
}

/** mulberry32: small deterministic PRNG, enough for test data. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seedBulkRequests(prisma: PrismaClient, count: number, ctx: BulkContext): Promise<void> {
  const already = await prisma.request.count({ where: { idempotencyKey: { startsWith: BULK_KEY_PREFIX } } });
  if (already > 0) {
    console.log(`${already} generated requests already present; none added`);
    return;
  }

  const random = prng(331);
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
  const between = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const start = Date.parse(`${PERIOD.from}T00:00:00Z`);
  const span = Date.parse(`${PERIOD.to}T23:59:59Z`) - start - 6 * 60 * MIN; // room for the history

  for (let offset = 0; offset < count; offset += BATCH) {
    const requests: Prisma.RequestCreateManyInput[] = [];
    const history: Prisma.RequestHistoryCreateManyInput[] = [];
    const ratings: Prisma.RatingCreateManyInput[] = [];

    for (let n = offset; n < Math.min(offset + BATCH, count); n++) {
      const id = randomUUID();
      const category = pick(ctx.categories);
      const staff = pick(ctx.staffByDepartment[category.department]);
      const createdAt = new Date(start + Math.floor(random() * span));
      const roll = random();
      // 60 % rated, 30 % done, 10 % cancelled by the guest before anyone claimed it.
      const status: RequestStatus = roll < 0.6 ? 'RATED' : roll < 0.9 ? 'DONE' : 'CANCELLED';
      const priority: RequestPriority = pick(['LOW', 'NORMAL', 'NORMAL', 'NORMAL', 'HIGH']);

      history.push({ requestId: id, actorType: 'GUEST', oldStatus: null, newStatus: 'CREATED', createdAt });
      let firstAssignedAt: Date | null = null;
      let startedAt: Date | null = null;
      let completedAt: Date | null = null;
      let cancelledAt: Date | null = null;

      if (status === 'CANCELLED') {
        cancelledAt = new Date(createdAt.getTime() + between(1, 15) * MIN);
        history.push({ requestId: id, actorType: 'GUEST', oldStatus: 'CREATED', newStatus: 'CANCELLED', createdAt: cancelledAt });
      } else {
        firstAssignedAt = new Date(createdAt.getTime() + between(1, 25) * MIN);
        startedAt = new Date(firstAssignedAt.getTime() + between(1, 10) * MIN);
        // Some requests miss their SLA target, so the breach rate is not zero.
        completedAt = new Date(startedAt.getTime() + between(3, category.slaTargetMinutes + 15) * MIN);
        history.push(
          { requestId: id, actorType: 'STAFF', actorUserId: staff, oldStatus: 'CREATED', newStatus: 'ASSIGNED', newAssignedStaffId: staff, createdAt: firstAssignedAt },
          { requestId: id, actorType: 'STAFF', actorUserId: staff, oldStatus: 'ASSIGNED', newStatus: 'IN_PROGRESS', createdAt: startedAt },
          { requestId: id, actorType: 'STAFF', actorUserId: staff, oldStatus: 'IN_PROGRESS', newStatus: 'DONE', createdAt: completedAt },
        );
        if (status === 'RATED') {
          const ratedAt = new Date(completedAt.getTime() + between(1, 180) * MIN);
          history.push({ requestId: id, actorType: 'GUEST', oldStatus: 'DONE', newStatus: 'RATED', createdAt: ratedAt });
          ratings.push({ requestId: id, score: pick([5, 5, 5, 4, 4, 4, 3, 2, 1]), createdAt: ratedAt });
        }
      }

      requests.push({
        id,
        roomId: pick(ctx.roomIds),
        categoryId: category.id,
        assignedStaffId: status === 'CANCELLED' ? null : staff,
        description: `Generated request ${n + 1} (${category.department})`,
        status,
        priority,
        slaTargetMinutes: category.slaTargetMinutes,
        createdAt,
        firstAssignedAt,
        startedAt,
        completedAt,
        cancelledAt,
        idempotencyKey: `${BULK_KEY_PREFIX}${n + 1}`,
        triageSource: 'NONE',
      });
    }

    // One transaction per batch: a failed batch leaves no request without its history.
    await prisma.$transaction([
      prisma.request.createMany({ data: requests }),
      prisma.requestHistory.createMany({ data: history }),
      prisma.rating.createMany({ data: ratings }),
    ]);
  }
  console.log(`${count} generated requests with their history ready (${PERIOD.from} to ${PERIOD.to})`);
}
