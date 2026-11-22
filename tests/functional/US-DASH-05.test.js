'use strict';

/**
 * US-DASH-05 — See how often targets are missed (manager-dashboard.md)
 *
 * SLA breach rate: share of requests that exceeded their category's target.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { seedVariant } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-DASH-05 See how often targets are missed', () => {
  test('Scenario 5.1: 2 of 10 breached -> rate 20% with count 2 of 10', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('breach-2-of-10');
    const res = await request(app)
      .get('/dashboard/metrics')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.sla).toBeDefined();
    expect(res.body.sla.breachRatePercent).toBe(20);
    expect(res.body.sla.breached).toBe(2);
    expect(res.body.sla.total).toBe(10);
  });
});
