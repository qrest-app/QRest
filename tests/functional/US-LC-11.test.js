'use strict';

/**
 * US-LC-11 — See requests that exceed their SLA (backend-request-lifecycle.md, D-4)
 *
 * An open request older than its category's target time is reported as breached,
 * without changing its status (a breach is not a state).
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

// Open request, category target 30 min, created 31 min ago.
const BREACHED_OPEN_REQ = 'req-breached-open';

describe('US-LC-11 See requests that exceed their SLA', () => {
  test('Scenario 11.1: open request past its target is flagged breached, status unchanged', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get(`/requests/${BREACHED_OPEN_REQ}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.slaBreached).toBe(true);
    // Still an open state, not a "breached" state.
    expect(['CREATED', 'ASSIGNED', 'IN_PROGRESS']).toContain(res.body.status);
  });
});
