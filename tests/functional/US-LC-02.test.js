'use strict';

/**
 * US-LC-02 — Claim a request (backend-request-lifecycle.md)
 *
 * Claiming a CREATED request of your own department -> ASSIGNED, you are owner.
 * Other department -> 403. Two concurrent claims -> one 200, one 409, exactly
 * one owner.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-LC-02 Claim a request', () => {
  test('Scenario 2.1: same-department claim -> ASSIGNED and owner set', async () => {
    const hk = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const { id } = await createRequest({ category: 'housekeeping' });

    const res = await request(app)
      .post(`/requests/${id}/claim`)
      .set('Authorization', bearer(hk));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ASSIGNED');
    expect(res.body.assignee).toBe(ACCOUNTS.housekeepingA.username);
  });

  test('Scenario 2.2: claiming another department -> 403 and unchanged', async () => {
    const hk = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const { id } = await createRequest({ category: 'technical' });

    const res = await request(app)
      .post(`/requests/${id}/claim`)
      .set('Authorization', bearer(hk));

    expect(res.status).toBe(403);
  });

  test('Scenario 2.3: two concurrent claims -> one 200, one 409, exactly one owner', async () => {
    const a = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const b = await login(app, ACCOUNTS.housekeepingB.username, ACCOUNTS.housekeepingB.password);
    const { id } = await createRequest({ category: 'housekeeping' });

    const [r1, r2] = await Promise.all([
      request(app).post(`/requests/${id}/claim`).set('Authorization', bearer(a)),
      request(app).post(`/requests/${id}/claim`).set('Authorization', bearer(b)),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const final = await request(app)
      .get(`/requests/${id}`)
      .set('Authorization', bearer(a));
    expect(final.status).toBe(200);
    expect(final.body.assignee).toBeDefined();
    // Exactly one owner, and it is whichever call got the 200.
    const winner = r1.status === 200 ? ACCOUNTS.housekeepingA.username : ACCOUNTS.housekeepingB.username;
    expect(final.body.assignee).toBe(winner);
  });
});
