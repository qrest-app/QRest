'use strict';

/**
 * Non-functional: DASHBOARD AT SCALE (Issue #15, D3 and B3; Zeynep's task 7)
 *
 * Owner of the seed: Zeynep (WBS 5.2). Reviewer of tests/: Abed.
 *
 * D-DASH-4 (manager-dashboard.md): the dashboard answers within 2 seconds for a
 * period that holds up to 10,000 requests. The seed's SEED_REQUESTS option writes
 * that many finished requests with their history (apps/api/prisma/seed-requests.ts),
 * in the period that tests/load/dashboard.k6.js queries. This file runs it as
 * `pnpm db:seed` does and times the dashboard routes through the API on the CI
 * runner. The k6 run on staging (Abed, step 5) uses the same data.
 *
 * The timings and the query plan of the history lookup are printed with the tag
 * [D-DASH-4], so the CI log is the measurement record (REPORT.md section 9.2).
 */

const path = require('path');
const { execFile } = require('child_process');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { prisma, truncateAll } = require('../support/fixtures');

jest.setTimeout(180000);

const API_DIR = path.join(__dirname, '..', '..', 'apps', 'api');
const TSX = path.join(API_DIR, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
const COUNT = 10000;
const PERIOD = 'from=2026-07-01&to=2026-09-30';
const LIMIT_MS = 2000; // D-DASH-4
const RUNS = 5;

function runSeed(extra = {}) {
  const base = { ...process.env };
  for (const name of ['SEED_MODE', 'SEED_PASSWORD', 'SEED_REQUESTS', 'ADMIN_USERNAME', 'ADMIN_PASSWORD']) delete base[name];
  return new Promise((resolve) => {
    execFile(TSX, ['prisma/seed.ts'], { cwd: API_DIR, env: { ...base, ...extra } }, (err, stdout, stderr) => {
      resolve({ code: err ? err.code || 1 : 0, output: `${stdout}${stderr}` });
    });
  });
}

/** Calls `url` once to warm up, then RUNS times; returns the sorted durations in ms. */
async function time(app, url, token) {
  const warm = await request(app).get(url).set('Authorization', bearer(token));
  expect(warm.status).toBe(200);
  const durations = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = process.hrtime.bigint();
    const res = await request(app).get(url).set('Authorization', bearer(token));
    durations.push(Number(process.hrtime.bigint() - t0) / 1e6);
    expect(res.status).toBe(200);
  }
  return durations.sort((a, b) => a - b);
}

const fmt = (d) => `median ${d[Math.floor(d.length / 2)].toFixed(0)} ms, slowest ${d[d.length - 1].toFixed(0)} ms`;

let app;
beforeAll(() => {
  app = createApp();
});

describe('Dashboard at scale (D-DASH-4)', () => {
  // One test: the shared setup resets the database before every test, so the
  // 10,000 requests are written and measured within the same test.
  test('SEED_REQUESTS=10000 writes consistent data once, and /dashboard/metrics and /dashboard/staff answer within 2 s', async () => {
    // 1. Seed: 10,000 finished requests with their history.
    await truncateAll();
    const run = await runSeed({ SEED_REQUESTS: String(COUNT) });
    expect(run).toMatchObject({ code: 0 });

    expect(await prisma.request.count()).toBe(COUNT);
    // Every request has its CREATED record; every RATED request its rating.
    expect(await prisma.requestHistory.count({ where: { newStatus: 'CREATED' } })).toBe(COUNT);
    expect(await prisma.rating.count()).toBe(await prisma.request.count({ where: { status: 'RATED' } }));

    // The timestamp columns equal the history records (components.md 5.1).
    const [mismatch] = await prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS n FROM "Request" r
      WHERE r."firstAssignedAt" IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'ASSIGNED')
         OR r."startedAt"       IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'IN_PROGRESS')
         OR r."completedAt"     IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'DONE')
         OR r."cancelledAt"     IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'CANCELLED')`);
    expect(mismatch.n).toBe(0);

    // A second run adds nothing.
    expect(await runSeed({ SEED_REQUESTS: String(COUNT) })).toMatchObject({ code: 0 });
    expect(await prisma.request.count()).toBe(COUNT);

    // 2. The dashboard over the whole period, as tests/load/dashboard.k6.js asks it.
    await prisma.$executeRawUnsafe('ANALYZE "Request", "RequestHistory", "Rating"');
    const token = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    expect(token).toBeDefined();

    const answer = await request(app).get(`/dashboard/metrics?${PERIOD}`).set('Authorization', bearer(token));
    expect(answer.status).toBe(200);
    expect(answer.body.totalRequests).toBe(COUNT);

    const metrics = await time(app, `/dashboard/metrics?${PERIOD}`, token);
    const staff = await time(app, `/dashboard/staff?${PERIOD}`, token);
    console.log(`[D-DASH-4] ${COUNT} requests, ${RUNS} warm runs each:
  /dashboard/metrics: ${fmt(metrics)}
  /dashboard/staff:   ${fmt(staff)}`);

    // 3. The plan of the history lookup of DashboardService.metrics, for the record:
    //    over the whole period (all 10,000 requests) and over one day (about 110).
    for (const [label, from, to] of [['whole period', '2026-07-01', '2026-10-01'], ['one day', '2026-08-15', '2026-08-16']]) {
      const plan = await prisma.$queryRawUnsafe(`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
        WITH m AS (SELECT id FROM "Request" WHERE "createdAt" >= '${from}' AND "createdAt" < '${to}')
        SELECT "requestId",
               MIN("createdAt") FILTER (WHERE "newStatus" = 'ASSIGNED') AS first_assigned,
               MIN("createdAt") FILTER (WHERE "newStatus" = 'DONE') AS done
        FROM "RequestHistory" WHERE "requestId" IN (SELECT id FROM m) GROUP BY "requestId"`);
      console.log(`[D-DASH-4] plan of the history lookup, ${label}:\n${plan.map((row) => row['QUERY PLAN']).join('\n')}`);
    }

    expect(metrics[metrics.length - 1]).toBeLessThan(LIMIT_MS);
    expect(staff[staff.length - 1]).toBeLessThan(LIMIT_MS);
  });
});
