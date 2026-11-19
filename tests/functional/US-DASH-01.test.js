'use strict';

/**
 * US-DASH-01 — See how fast the hotel responds (manager-dashboard.md)
 *
 * Average first response time and resolution time, computed from history.
 * Unfinished and cancelled requests do not distort the averages.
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

// Period seeded with 3 completed requests: FRT 2/4/6 min, resolution 10/20/30 min.
const PERIOD = { from: '2026-10-01', to: '2026-10-07' };

describe('US-DASH-01 See how fast the hotel responds', () => {
  test('Scenario 1.1: averages match the history (FRT 4 min, resolution 20 min)', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seed the variant, then plain request (no ?seed=).
    await seedVariant('frt-4-res-20');
    const res = await request(app)
      .get(`/dashboard/metrics?from=${PERIOD.from}&to=${PERIOD.to}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.firstResponseMinutes).toBe(4);
    expect(res.body.resolutionMinutes).toBe(20);
  });

  test('Scenario 1.2: an unfinished and a cancelled request do not change the averages', async () => {
    // Same period but seeded additionally with one CREATED and one CANCELLED
    // request (seed variant "with-noise"); averages must be identical.
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('with-noise');
    const res = await request(app)
      .get(`/dashboard/metrics?from=${PERIOD.from}&to=${PERIOD.to}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.firstResponseMinutes).toBe(4);
    expect(res.body.resolutionMinutes).toBe(20);
  });
});
