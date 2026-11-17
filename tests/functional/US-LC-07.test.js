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
const { createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-LC-07 Cancel a request as a manager', () => {
  test.each([
    ['CREATED', { status: 'CREATED' }],
    ['ASSIGNED', { status: 'ASSIGNED', assignee: 'hkA' }],
    ['IN_PROGRESS', { status: 'IN_PROGRESS', assignee: 'hkA' }],
  ])('Scenario 7.1: manager cancels a %s request -> CANCELLED', async (_state, opts) => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const { id } = await createRequest(opts);

    const res = await request(app)
      .post(`/requests/${id}/cancel`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');
  });
});
