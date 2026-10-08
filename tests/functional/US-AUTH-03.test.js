'use strict';

/**
 * US-AUTH-03 — Log out (backend-auth.md)
 *
 * After logout, the old refresh token must stop working (D-AUTH-2: refresh
 * token is invalidated server-side).
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { bearer, ACCOUNTS } = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-AUTH-03 Log out', () => {
  test('Scenario 3.1: a refresh token reused after logout -> 401', async () => {
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.housekeepingA.username, password: ACCOUNTS.housekeepingA.password });
    expect(loginRes.status).toBe(200);
    const { accessToken, refreshToken } = loginRes.body;

    const logout = await request(app)
      .post('/auth/logout')
      .set('Authorization', bearer(accessToken))
      .send({ refreshToken });
    expect(logout.status).toBe(200);

    // The same refresh token must now be rejected.
    const reuse = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken });
    expect(reuse.status).toBe(401);
  });
});
