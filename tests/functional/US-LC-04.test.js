'use strict';

/**
 * US-LC-04 — Release a request (backend-request-lifecycle.md, D-1)
 *
 * The owner releases an ASSIGNED request -> CREATED, no assignee, claimable again.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

const ASSIGNED_TO_A = 'req-assigned-to-A';

describe('US-LC-04 Release a request', () => {
  test('Scenario 4.1: owner releases ASSIGNED -> CREATED, no owner, claimable again', async () => {
    const a = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);

    const res = await request(app)
      .post(`/requests/${ASSIGNED_TO_A}/release`)
      .set('Authorization', bearer(a));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CREATED');
    expect(res.body.assignee == null).toBe(true);

    // It can be claimed again afterwards.
    const reclaim = await request(app)
      .post(`/requests/${ASSIGNED_TO_A}/claim`)
      .set('Authorization', bearer(a));
    expect(reclaim.status).toBe(200);
    expect(reclaim.body.status).toBe('ASSIGNED');
  });
});
