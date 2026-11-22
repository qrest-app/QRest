import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ApiErrorCode, DashboardAverage, FieldErrorCode, NO_DATA, UserRole } from '@qrest/shared';
import { ApiException } from '../common/api-exception';
import { hotelTimeZone } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { SlaService } from '../requests/sla.service';
import { DashboardFilter, hotelToday, parseDashboardFilter } from './dashboard-filter';

/** An average for the answer: one decimal, or "no data" when nothing was measured (D-DASH-2). */
function average(value: number | null): DashboardAverage {
  return value === null ? NO_DATA : Math.round(value * 10) / 10;
}

/**
 * Manager dashboard (US-DASH-01 to 06; see-dashboard.puml; manager-dashboard.md
 * section 1).
 *
 * Every number is computed in PostgreSQL from RequestHistory, the source of truth
 * for times (components.md 5.1), except the SLA breach rate: it runs
 * SlaService.isBreached over the matching rows, so the breach rule exists in one
 * place only (components.md 5.2).
 *
 * "Matching requests" are the same for every metric of one answer: created
 * within the date range (days in the hotel's time zone, both ends included), of
 * the chosen category, and held by the chosen staff member (assignedStaffId;
 * after DONE that is the person who completed it).
 */
@Injectable()
export class DashboardService {
  private readonly timeZone = hotelTimeZone();

  constructor(
    private readonly prisma: PrismaService,
    private readonly sla: SlaService,
  ) {}

  /** Checks the query and the ids in it; the defaults use today in the hotel's time zone. */
  async filter(query: Record<string, unknown>, now = new Date()): Promise<DashboardFilter> {
    const filter = parseDashboardFilter(query, hotelToday(this.timeZone, now));
    const [category, staff] = await Promise.all([
      filter.categoryId ? this.prisma.category.findUnique({ where: { id: filter.categoryId } }) : null,
      filter.staffId ? this.prisma.user.findUnique({ where: { id: filter.staffId } }) : null,
    ]);
    const errors: Record<string, FieldErrorCode> = {};
    if (filter.categoryId && !category) errors.categoryId = FieldErrorCode.UNKNOWN_CATEGORY;
    if (filter.staffId && staff?.role !== UserRole.STAFF) errors.staffId = FieldErrorCode.UNKNOWN_STAFF;
    if (Object.keys(errors).length > 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, ApiErrorCode.VALIDATION_FAILED, 'Unknown filter value', { errors });
    }
    return filter;
  }

  /** GET /dashboard/metrics. */
  async metrics(filter: DashboardFilter, now = new Date()) {
    const matching = this.matching(filter, true);

    const [totals] = await this.prisma.$queryRaw<
      { total: number; first_response: number | null; resolution: number | null; rating_avg: number | null; rating_count: number }[]
    >`
      WITH m AS (${matching}),
      h AS (
        SELECT "requestId",
               MIN("createdAt") FILTER (WHERE "newStatus" = 'ASSIGNED') AS first_assigned,
               MIN("createdAt") FILTER (WHERE "newStatus" = 'DONE') AS done
        FROM "RequestHistory" WHERE "requestId" IN (SELECT id FROM m) GROUP BY "requestId"
      )
      SELECT
        (SELECT COUNT(*) FROM m)::int AS total,
        -- First ASSIGNED record (US-LC-10 10.2) and the DONE record; AVG skips the
        -- nulls, so an unclaimed or unfinished request does not count (US-DASH-01 1.2).
        -- Cancelled requests never count in a time metric (manager-dashboard.md 1).
        (SELECT AVG(EXTRACT(EPOCH FROM (h.first_assigned - m."createdAt")) / 60)
           FROM m JOIN h ON h."requestId" = m.id WHERE m.status <> 'CANCELLED')::float8 AS first_response,
        (SELECT AVG(EXTRACT(EPOCH FROM (h.done - m."createdAt")) / 60)
           FROM m JOIN h ON h."requestId" = m.id WHERE m.status <> 'CANCELLED')::float8 AS resolution,
        (SELECT AVG(r.score) FROM m JOIN "Rating" r ON r."requestId" = m.id WHERE m.status = 'RATED')::float8 AS rating_avg,
        (SELECT COUNT(*) FROM m JOIN "Rating" r ON r."requestId" = m.id WHERE m.status = 'RATED')::int AS rating_count`;

    // Cancelled requests count here: they show demand (manager-dashboard.md 1).
    // Grouped by id; both names come along, so a deactivated category keeps its
    // name on the dashboard in either language (Güney, PR #11).
    const byCategory = await this.prisma.$queryRaw<
      { id: string; nameTR: string; nameEN: string; isActive: boolean; count: number }[]
    >`
      WITH m AS (${matching})
      SELECT c.id, c."nameTR", c."nameEN", c."isActive", COUNT(*)::int AS count
      FROM m JOIN "Category" c ON c.id = m."categoryId"
      GROUP BY c.id
      ORDER BY count DESC, c."nameEN"`;
    // createdAt is stored as UTC; AT TIME ZONE 'UTC' marks it so, the second
    // AT TIME ZONE turns it into the hotel's wall clock (US-DASH-02 2.2).
    const byHour = await this.prisma.$queryRaw<{ hour: number; count: number }[]>`
      WITH m AS (${matching})
      SELECT EXTRACT(HOUR FROM (m."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${this.timeZone})::int AS hour,
             COUNT(*)::int AS count
      FROM m GROUP BY 1`;

    // SLA breach rate: open, DONE and RATED requests; cancelled ones never count.
    const forSla = await this.prisma.$queryRaw<
      { status: string; createdAt: Date; completedAt: Date | null; slaTargetMinutes: number }[]
    >`
      WITH m AS (${matching})
      SELECT r.status, r."createdAt", r."completedAt", r."slaTargetMinutes"
      FROM m JOIN "Request" r ON r.id = m.id WHERE r.status <> 'CANCELLED'`;
    const breached = forSla.filter((r) => this.sla.isBreached(r, now)).length;

    const peakHours: Record<string, number> = {};
    for (let h = 0; h < 24; h++) peakHours[String(h)] = 0;
    for (const row of byHour) peakHours[String(row.hour)] = row.count;

    return {
      totalRequests: totals.total,
      firstResponseMinutes: average(totals.first_response),
      resolutionMinutes: average(totals.resolution),
      // Keyed by nameEN, the readable key (US-DASH-02 reads it this way).
      categoryDistribution: Object.fromEntries(byCategory.map((r) => [r.nameEN, r.count])),
      // The same counts with the id and both names, inactive categories included.
      categories: byCategory.map((r) => ({
        categoryId: r.id,
        nameTR: r.nameTR,
        nameEN: r.nameEN,
        isActive: r.isActive,
        count: r.count,
      })),
      peakHours,
      satisfaction: { average: average(totals.rating_avg), count: totals.rating_count },
      sla: {
        breachRatePercent: forSla.length === 0 ? NO_DATA : average((breached / forSla.length) * 100),
        breached,
        total: forSla.length,
      },
      appliedFilters: await this.appliedFilters(filter),
    };
  }

  /**
   * GET /dashboard/staff (US-DASH-04). Per STAFF account: requests it completed
   * (the actor of the DONE record), the average time from its last claim before
   * DONE to DONE, and the average rating of those requests. A request claimed by
   * A, released and completed by B counts for B only (4.2), because only B is the
   * actor of its DONE record. Active staff are listed with 0; a deactivated account
   * only when it completed something in the range (its work still counts).
   * `ratingCount` is the number of ratings behind `avgRating`; `openNow` counts the
   * ASSIGNED and IN_PROGRESS requests the account holds at the moment of the call,
   * independent of the filter (Güney, PR #11).
   */
  async staffPerformance(filter: DashboardFilter) {
    const matching = this.matching(filter, false);
    const rows = await this.prisma.$queryRaw<
      {
        staffId: string;
        username: string;
        departmentId: string | null;
        isActive: boolean;
        completed: number;
        claim_to_done: number | null;
        rating_avg: number | null;
        rating_count: number;
        open_now: number;
      }[]
    >`
      WITH m AS (${matching}),
      done AS (
        SELECT h."requestId" AS id, h."actorUserId" AS staff, h."createdAt" AS done_at
        FROM "RequestHistory" h WHERE h."newStatus" = 'DONE' AND h."requestId" IN (SELECT id FROM m)
      ),
      claimed AS (
        SELECT d.*, (
          SELECT MAX(h."createdAt") FROM "RequestHistory" h
          WHERE h."requestId" = d.id AND h."newAssignedStaffId" = d.staff AND h."createdAt" <= d.done_at
        ) AS claimed_at
        FROM done d
      )
      SELECT u.id AS "staffId", u.username, u."departmentId", u."isActive",
             COUNT(c.id)::int AS completed,
             AVG(EXTRACT(EPOCH FROM (c.done_at - c.claimed_at)) / 60)::float8 AS claim_to_done,
             AVG(r.score)::float8 AS rating_avg,
             COUNT(r."requestId")::int AS rating_count,
             -- Requests the account holds right now; not limited by the filter.
             (SELECT COUNT(*) FROM "Request" o
               WHERE o."assignedStaffId" = u.id AND o.status IN ('ASSIGNED', 'IN_PROGRESS'))::int AS open_now
      FROM "User" u
      LEFT JOIN claimed c ON c.staff = u.id
      LEFT JOIN "Rating" r ON r."requestId" = c.id
      WHERE u.role = 'STAFF'
        AND (u."isActive" OR c.id IS NOT NULL)
        AND (${filter.staffId}::uuid IS NULL OR u.id = ${filter.staffId}::uuid)
      GROUP BY u.id, u.username, u."departmentId", u."isActive"
      ORDER BY u.username`;

    return {
      // `id` and `staffId` carry the same value: `id` for the screens (Güney,
      // PR #11), `staffId` as the filter parameter is named.
      staff: rows.map((r) => ({
        id: r.staffId,
        staffId: r.staffId,
        username: r.username,
        departmentId: r.departmentId,
        isActive: r.isActive,
        completed: r.completed,
        avgClaimToDoneMinutes: average(r.claim_to_done),
        avgRating: average(r.rating_avg),
        ratingCount: r.rating_count,
        openNow: r.open_now,
      })),
      appliedFilters: await this.appliedFilters(filter),
    };
  }

  /**
   * The requests of the filter, as one SQL fragment for every metric.
   * The day range becomes two UTC instants: midnight of `from` and midnight after
   * `to` in the hotel's zone. Comparing the stored column with constants keeps the
   * createdAt index usable (D-DASH-4).
   */
  private matching(filter: DashboardFilter, withStaff: boolean): Prisma.Sql {
    const tz = this.timeZone;
    return Prisma.sql`
      SELECT r.id, r."createdAt", r.status, r."categoryId"
      FROM "Request" r
      WHERE r."createdAt" >= ((${filter.from}::date)::timestamp AT TIME ZONE ${tz}) AT TIME ZONE 'UTC'
        AND r."createdAt" < ((${filter.to}::date + 1)::timestamp AT TIME ZONE ${tz}) AT TIME ZONE 'UTC'
        AND (${filter.categoryId}::uuid IS NULL OR r."categoryId" = ${filter.categoryId}::uuid)
        ${withStaff ? Prisma.sql`AND (${filter.staffId}::uuid IS NULL OR r."assignedStaffId" = ${filter.staffId}::uuid)` : Prisma.empty}`;
  }

  /** What the answer was computed for, with readable keys next to the ids (components.md 4). */
  private async appliedFilters(filter: DashboardFilter) {
    const [category, staff] = await Promise.all([
      filter.categoryId ? this.prisma.category.findUnique({ where: { id: filter.categoryId } }) : null,
      filter.staffId ? this.prisma.user.findUnique({ where: { id: filter.staffId } }) : null,
    ]);
    return {
      from: filter.from,
      to: filter.to,
      rangeDays: filter.rangeDays,
      timeZone: this.timeZone,
      categoryId: filter.categoryId,
      category: category?.nameEN ?? 'all',
      staffId: filter.staffId,
      staff: staff?.username ?? 'all',
    };
  }
}
