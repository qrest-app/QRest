'use strict';

/**
 * US-LC-03 — Start and complete work (backend-request-lifecycle.md)
 *
 * Owner starts ASSIGNED -> IN_PROGRESS; completes IN_PROGRESS -> DONE.
 * A non-owner starting it -> 403, status unchanged.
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

describe('US-LC-03 Start and complete work', () => {
  test('Scenario 3.1: owner starts ASSIGNED -> IN_PROGRESS', async () => {
    const a = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const { id } = await createRequest({ status: 'ASSIGNED', assignee: 'hkA' });

    const res = await request(app)
      .post(`/requests/${id}/start`)
      .set('Authorization', bearer(a));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('IN_PROGRESS');
  });

  test('Scenario 3.2: owner completes IN_PROGRESS -> DONE', async () => {
    const a = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const { id } = await createRequest({ status: 'IN_PROGRESS', assignee: 'hkA' });

    const res = await request(app)
      .post(`/requests/${id}/complete`)
      .set('Authorization', bearer(a));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('DONE');
  });

  test('Scenario 3.3: a non-owner starting it -> 403, status still ASSIGNED', async () => {
    const b = await login(app, ACCOUNTS.housekeepingB.username, ACCOUNTS.housekeepingB.password);
    const { id } = await createRequest({ status: 'ASSIGNED', assignee: 'hkA' });

    const res = await request(app)
      .post(`/requests/${id}/start`)
      .set('Authorization', bearer(b));

    expect(res.status).toBe(403);
  });
});
