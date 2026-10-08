'use strict';

/**
 * US-DASH-07 — Keep the dashboard for managers (manager-dashboard.md)
 *
 * A staff account requesting any dashboard data -> 403.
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

describe('US-DASH-07 Keep the dashboard for managers', () => {
  test('Scenario 7.1: staff account on dashboard metrics -> 403', async () => {
    const staff = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const res = await request(app)
      .get('/dashboard/metrics')
      .set('Authorization', bearer(staff));

    expect(res.status).toBe(403);
  });

  test('Scenario 7.1b: staff account on the staff-performance view -> 403', async () => {
    const staff = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const res = await request(app)
      .get('/dashboard/staff')
      .set('Authorization', bearer(staff));

    expect(res.status).toBe(403);
  });
});
