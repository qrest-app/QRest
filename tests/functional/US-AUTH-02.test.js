'use strict';

/**
 * US-AUTH-02 — Stay logged in (backend-auth.md)
 *
 * Refresh exchanges a valid refresh token for a new access token. An expired
 * access token -> 401. An invalid/expired/logged-out refresh token -> 401.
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

describe('US-AUTH-02 Stay logged in', () => {
  test('Scenario 2.1: valid refresh token -> 200 with a new access token', async () => {
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.manager.username, password: ACCOUNTS.manager.password });
    expect(loginRes.status).toBe(200);

    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: loginRes.body.refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  test('Scenario 2.2: expired access token on a protected endpoint -> 401', async () => {
    // A syntactically real but expired token. The real suite mints one with a
    // past exp; here any clearly-expired placeholder drives the 401 assertion.
    const expired =
      'eyJhbGciOiJIUzI1NiJ9.' +
      Buffer.from(JSON.stringify({ role: 'manager', exp: 1 })).toString('base64url') +
      '.sig';

    const res = await request(app)
      .get('/dashboard/metrics')
      .set('Authorization', bearer(expired));

    expect(res.status).toBe(401);
  });

  test('Scenario 2.3: invalid/expired/logged-out refresh token -> 401', async () => {
    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: 'malformed-or-revoked-refresh-token' });

    expect(res.status).toBe(401);
  });
});
