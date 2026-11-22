'use strict';

/**
 * US-DASH-06 — Narrow the numbers down (manager-dashboard.md)
 *
 * Filters: date range (inclusive of both ends), category, staff member, combined
 * with AND. No match -> zero counts and "no data" averages. End before start
 * -> 400. Default view -> last 7 days, all categories, all staff.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { seedVariant, categoryId, userId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-DASH-06 Narrow the numbers down', () => {
  test('Scenario 6.1: date range includes both ends', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // Seed: one request each on 1, 2, 3 Oct. Range 1->2 Oct counts 2, not 3.
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('oct-1-2-3');
    const res = await request(app)
      .get('/dashboard/metrics?from=2026-10-01&to=2026-10-02')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.totalRequests).toBe(2);
  });

  test('Scenario 6.2: filters combine with AND', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('combo');
    const res = await request(app)
      .get(
        '/dashboard/metrics?from=2026-10-01&to=2026-10-07' +
          `&categoryId=${categoryId('technical')}&staffId=${userId('hkA')}`
      )
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    // Every counted request matches all three filters; the seed makes that 1.
    expect(res.body.totalRequests).toBe(1);
  });

  test('Scenario 6.3: nothing matches -> zero counts, "no data" averages', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant('empty') instead of ?seed=.
    await seedVariant('empty');
    const res = await request(app)
      .get('/dashboard/metrics?from=2026-10-01&to=2026-10-07')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.totalRequests).toBe(0);
    expect(res.body.firstResponseMinutes).toBe('no data');
    expect(res.body.satisfaction).toBeDefined();
    expect(res.body.satisfaction.average).toBe('no data');
  });

  test('Scenario 6.4: end date before start date -> 400', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get('/dashboard/metrics?from=2026-10-07&to=2026-10-01')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(400);
  });

  test('Scenario 6.5: default view -> last 7 days, all categories, all staff', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get('/dashboard/metrics')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.appliedFilters).toBeDefined();
    expect(res.body.appliedFilters).toMatchObject({
      rangeDays: 7,
      category: 'all',
      staff: 'all',
    });
  });
});
