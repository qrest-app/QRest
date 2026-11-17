'use strict';

/**
 * US-DASH-04 — Compare staff workload and results (manager-dashboard.md)
 *
 * Per staff member: completed count, average claim->DONE time, average rating.
 * A released-then-reclaimed request counts only for whoever finished it.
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

describe('US-DASH-04 Compare staff workload and results', () => {
  test('Scenario 4.1: A completed 4, B completed 1, each with its metrics', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('a4-b1');
    const res = await request(app)
      .get('/dashboard/staff')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    const rows = res.body.staff || [];
    const a = rows.find((r) => r.username === ACCOUNTS.housekeepingA.username);
    const b = rows.find((r) => r.username === ACCOUNTS.housekeepingB.username);

    expect(a).toBeDefined();
    expect(b).toBeDefined();
    expect(a.completed).toBe(4);
    expect(b.completed).toBe(1);
    for (const row of [a, b]) {
      expect(row).toHaveProperty('avgClaimToDoneMinutes');
      expect(row).toHaveProperty('avgRating');
    }
  });

  test('Scenario 4.2: a request claimed by A, released, finished by B counts for B only', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    // CHANGED (Güney 2): seedVariant instead of ?seed=.
    await seedVariant('released-A-finished-B');
    const res = await request(app)
      .get('/dashboard/staff')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    const rows = res.body.staff || [];
    const a = rows.find((r) => r.username === ACCOUNTS.housekeepingA.username) || { completed: 0 };
    const b = rows.find((r) => r.username === ACCOUNTS.housekeepingB.username);

    expect(b).toBeDefined();
    expect(b.completed).toBe(1);
    expect(a.completed).toBe(0);
  });
});
