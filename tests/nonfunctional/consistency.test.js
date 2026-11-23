'use strict';

/**
 * Non-functional: REQUEST COLUMNS vs REQUEST HISTORY (Issue #15, D4 and B3; Zeynep's task 5)
 *
 * Owner of the schema: Zeynep (WBS 5.2). Reviewer of tests/: Abed.
 *
 * components.md section 5.1: RequestHistory is the source of truth for the time
 * metrics; the timestamp columns of Request are a copy, kept equal by one write
 * path, one transaction and one clock, and "a consistency test compares, for each
 * request, every column with the matching history record". This is that test.
 *
 * Every request here is driven through the API (guest create, claim, release,
 * start, complete, rate, cancel, reassign, priority change), never written by a
 * fixture, so the test checks what RequestsService and RequestLifecycleService
 * really store. For each request it compares:
 *   createdAt        = the CREATED record
 *   firstAssignedAt  = the first ASSIGNED record (a release keeps it, US-LC-10 10.2)
 *   startedAt        = the IN_PROGRESS record
 *   completedAt      = the DONE record (SlaService reads it, components.md 5.2)
 *   cancelledAt      = the CANCELLED record
 *   status           = newStatus of the last status record
 *   assignedStaffId  = newAssignedStaffId of the last assignment record
 *   Rating.createdAt = the RATED record, and a rating only for RATED
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken, login, bearer, ACCOUNTS } = require('../support/helpers');
const { prisma, categoryId, userId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

const GUEST = makeValidToken(101);

async function guestCreate() {
  const res = await request(app)
    .post(`/g/${GUEST}/requests`)
    .send({ categoryId: categoryId('housekeeping'), description: 'Towels please' });
  expect(res.status).toBe(201);
  return res.body.id;
}

/** POST as a logged-in user; expects 200. */
async function act(token, path, body) {
  const res = await request(app).post(path).set('Authorization', bearer(token)).send(body || {});
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res.body;
}

async function guestAct(id, action, body) {
  const res = await request(app).post(`/g/${GUEST}/requests/${id}/${action}`).send(body || {});
  expect({ action, status: res.status }).toEqual({ action, status: 200 });
}

const time = (d) => (d ? new Date(d).toISOString() : null);

/** Compares every copy on the Request row with its RequestHistory record. */
async function expectConsistent(id) {
  const row = await prisma.request.findUnique({ where: { id }, include: { rating: true } });
  const history = await prisma.requestHistory.findMany({ where: { requestId: id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  expect(row).not.toBeNull();

  const first = (status) => time(history.find((h) => h.newStatus === status)?.createdAt);
  const statusRecords = history.filter((h) => h.newStatus !== null);
  const assignmentRecords = history.filter((h) => h.oldAssignedStaffId !== null || h.newAssignedStaffId !== null);

  expect({
    createdAt: time(row.createdAt),
    firstAssignedAt: time(row.firstAssignedAt),
    startedAt: time(row.startedAt),
    completedAt: time(row.completedAt),
    cancelledAt: time(row.cancelledAt),
    status: row.status,
    assignedStaffId: row.assignedStaffId,
    ratedAt: time(row.rating?.createdAt),
  }).toEqual({
    createdAt: first('CREATED'),
    firstAssignedAt: first('ASSIGNED'),
    startedAt: first('IN_PROGRESS'),
    completedAt: first('DONE'),
    cancelledAt: first('CANCELLED'),
    status: statusRecords[statusRecords.length - 1].newStatus,
    assignedStaffId: assignmentRecords.length ? assignmentRecords[assignmentRecords.length - 1].newAssignedStaffId : null,
    ratedAt: first('RATED'),
  });
  // The first record is the creation by the guest (components.md 5.1, the one exception).
  expect(history[0]).toMatchObject({ oldStatus: null, newStatus: 'CREATED', actorType: 'GUEST' });
  return { row, history };
}

const staffLogin = (account) => login(app, account.username, account.password);

describe('Consistency: Request columns equal RequestHistory (components.md 5.1)', () => {
  test('US-LC-10: created, claimed, started, completed and rated through the API', async () => {
    const hkA = await staffLogin(ACCOUNTS.housekeepingA);
    const id = await guestCreate();
    await act(hkA, `/requests/${id}/claim`);
    await act(hkA, `/requests/${id}/start`);
    await act(hkA, `/requests/${id}/complete`);
    await guestAct(id, 'rate', { score: 5 });

    const { row, history } = await expectConsistent(id);
    expect(row.status).toBe('RATED');
    expect(history.map((h) => h.newStatus)).toEqual(['CREATED', 'ASSIGNED', 'IN_PROGRESS', 'DONE', 'RATED']);
  });

  test('US-LC-10 10.2: a release and a second claim keep the first claim time', async () => {
    const hkA = await staffLogin(ACCOUNTS.housekeepingA);
    const hkB = await staffLogin(ACCOUNTS.housekeepingB);
    const id = await guestCreate();
    await act(hkA, `/requests/${id}/claim`);
    await act(hkA, `/requests/${id}/release`);
    await act(hkB, `/requests/${id}/claim`);
    await act(hkB, `/requests/${id}/start`);
    await act(hkB, `/requests/${id}/complete`);

    const { row, history } = await expectConsistent(id);
    const claims = history.filter((h) => h.newStatus === 'ASSIGNED');
    expect(claims).toHaveLength(2);
    expect(time(row.firstAssignedAt)).toBe(time(claims[0].createdAt));
    expect(row.assignedStaffId).toBe(userId('hkB'));
  });

  test('US-LC-07: a guest cancels a CREATED request', async () => {
    const id = await guestCreate();
    await guestAct(id, 'cancel');

    const { row } = await expectConsistent(id);
    expect(row.status).toBe('CANCELLED');
    expect(row.firstAssignedAt).toBeNull();
  });

  test('US-LC-07: a guest cancels an ASSIGNED request; the assignee stays as recorded', async () => {
    const hkA = await staffLogin(ACCOUNTS.housekeepingA);
    const id = await guestCreate();
    await act(hkA, `/requests/${id}/claim`);
    await guestAct(id, 'cancel');

    const { row } = await expectConsistent(id);
    expect(row.status).toBe('CANCELLED');
    expect(row.startedAt).toBeNull();
  });

  test('US-LC-07: a manager cancels an IN_PROGRESS request', async () => {
    const hkA = await staffLogin(ACCOUNTS.housekeepingA);
    const mgr = await staffLogin(ACCOUNTS.manager);
    const id = await guestCreate();
    await act(hkA, `/requests/${id}/claim`);
    await act(hkA, `/requests/${id}/start`);
    await act(mgr, `/requests/${id}/cancel`);

    const { row } = await expectConsistent(id);
    expect(row.status).toBe('CANCELLED');
    expect(row.completedAt).toBeNull();
  });

  test('US-LC-05, US-AI-02: priority change and reassignment by a manager, then completed', async () => {
    const hkB = await staffLogin(ACCOUNTS.housekeepingB);
    const mgr = await staffLogin(ACCOUNTS.manager);
    const id = await guestCreate();

    const priority = await request(app).patch(`/requests/${id}/priority`).set('Authorization', bearer(mgr)).send({ priority: 'HIGH' });
    expect(priority.status).toBe(200);
    await act(mgr, `/requests/${id}/reassign`, { staffId: userId('hkA') });
    await act(mgr, `/requests/${id}/reassign`, { staffId: userId('hkB') });
    await act(hkB, `/requests/${id}/start`);
    await act(hkB, `/requests/${id}/complete`);

    const { row } = await expectConsistent(id);
    expect(row.status).toBe('DONE');
    expect(row.priority).toBe('HIGH');
    expect(row.assignedStaffId).toBe(userId('hkB'));
  });

  test('every request of a mixed day is consistent (the check over the whole table)', async () => {
    const hkA = await staffLogin(ACCOUNTS.housekeepingA);
    const ids = [];
    for (let i = 0; i < 6; i++) ids.push(await guestCreate());
    await act(hkA, `/requests/${ids[1]}/claim`);
    for (const id of ids.slice(2)) {
      await act(hkA, `/requests/${id}/claim`);
      await act(hkA, `/requests/${id}/start`);
    }
    for (const id of ids.slice(3)) await act(hkA, `/requests/${id}/complete`);
    await guestAct(ids[4], 'rate', { score: 4 });
    await guestAct(ids[0], 'cancel');

    // One SQL pass over every request, as the dashboard reads them.
    const [mismatch] = await prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS n FROM "Request" r
      WHERE r."createdAt"       IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'CREATED')
         OR r."firstAssignedAt" IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'ASSIGNED')
         OR r."startedAt"       IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'IN_PROGRESS')
         OR r."completedAt"     IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'DONE')
         OR r."cancelledAt"     IS DISTINCT FROM (SELECT MIN(h."createdAt") FROM "RequestHistory" h WHERE h."requestId" = r.id AND h."newStatus" = 'CANCELLED')`);
    expect(await prisma.request.count()).toBe(6);
    expect(mismatch.n).toBe(0);
    for (const id of ids) await expectConsistent(id);
  });
});
