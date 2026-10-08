'use strict';

/**
 * US-ADMIN-05 — Keep administration for admins (hotel-administration.md)
 *
 * A manager or a staff member calling any administration endpoint -> 403.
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

describe('US-ADMIN-05 Keep administration for admins', () => {
  test.each([
    ['manager', ACCOUNTS.manager],
    ['staff', ACCOUNTS.housekeepingA],
  ])('Scenario 5.1: %s calling an admin endpoint -> 403', async (_role, account) => {
    const token = await login(app, account.username, account.password);
    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(token))
      .send({ number: 202 });

    expect(res.status).toBe(403);
  });
});
