'use strict';

/**
 * US-LC-07 — Cancel a request as a manager (backend-request-lifecycle.md)
 *
 * A manager cancels any non-finished request (CREATED/ASSIGNED/IN_PROGRESS)
 * -> CANCELLED.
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

describe('US-LC-07 Cancel a request as a manager', () => {
  test.each([
    ['CREATED', 'req-101-created'],
    ['ASSIGNED', 'req-assigned-to-A'],
    ['IN_PROGRESS', 'req-101-inprogress'],
  ])('Scenario 7.1: manager cancels a %s request -> CANCELLED', async (_state, reqId) => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .post(`/requests/${reqId}/cancel`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');
  });
});
