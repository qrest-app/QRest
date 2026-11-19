'use strict';

/**
 * US-DASH-02 — See what guests ask for and when (manager-dashboard.md)
 *
 * Category distribution (all requests incl. cancelled). Peak hours by hour of
 * creation in the hotel's local time, regardless of server time zone.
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

const PERIOD = { from: '2026-10-01', to: '2026-10-07' };

describe('US-DASH-02 See what guests ask for and when', () => {
  test('Scenario 2.1: category distribution 5/3/2, total 10', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('dist-5-3-2');
    const res = await request(app)
      .get(`/dashboard/metrics?from=${PERIOD.from}&to=${PERIOD.to}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    const dist = res.body.categoryDistribution || {};
    expect(dist.housekeeping).toBe(5);
    expect(dist.technical).toBe(3);
    expect(dist.roomService).toBe(2);
    const total = Object.values(dist).reduce((a, b) => a + b, 0);
    expect(total).toBe(10);
  });

  test('Scenario 2.2: a 23:30 hotel-time request is counted in hour 23', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('one-at-2330');
    const res = await request(app)
      .get(`/dashboard/metrics?from=${PERIOD.from}&to=${PERIOD.to}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    const peak = res.body.peakHours || {};
    expect(peak['23']).toBe(1);
  });
});
