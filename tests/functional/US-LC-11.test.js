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
const { createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-LC-11 See requests that exceed their SLA', () => {
  test('Scenario 11.1: open request past its target is flagged breached, status unchanged', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // Open request, housekeeping target 30 min, created 31 min ago.
    const { id } = await createRequest({
      category: 'housekeeping', status: 'CREATED',
      createdAt: new Date(Date.now() - 31 * 60 * 1000),
    });
    const res = await request(app)
      .get(`/requests/${id}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.slaBreached).toBe(true);
    // Still an open state, not a "breached" state.
    expect(['CREATED', 'ASSIGNED', 'IN_PROGRESS']).toContain(res.body.status);
  });
});
