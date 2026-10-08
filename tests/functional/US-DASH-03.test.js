'use strict';

/**
 * US-DASH-03 — See how satisfied guests are (manager-dashboard.md)
 *
 * Average rating with count. With no ratings, satisfaction is "no data", not 0
 * (D-DASH-2).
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

describe('US-DASH-03 See how satisfied guests are', () => {
  test('Scenario 3.1: ratings 5/4/3 -> average 4.0 from 3 ratings', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get('/dashboard/metrics?seed=ratings-5-4-3')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.satisfaction).toBeDefined();
    expect(res.body.satisfaction.average).toBe(4.0);
    expect(res.body.satisfaction.count).toBe(3);
  });

  test('Scenario 3.2: no rated request -> "no data", not 0', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get('/dashboard/metrics?seed=no-ratings')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.satisfaction).toBeDefined();
    expect(res.body.satisfaction.average).toBe('no data');
    expect(res.body.satisfaction.average).not.toBe(0);
  });
});
