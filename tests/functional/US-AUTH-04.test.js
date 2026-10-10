'use strict';

/**
 * US-AUTH-04 — Access only what my role permits (backend-auth.md)
 *
 * No token -> 401. Wrong role -> 403. A token whose role claim was edited to
 * "admin" -> 401 (signature no longer matches).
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

describe('US-AUTH-04 Access only what my role permits', () => {
  test('Scenario 4.1: no access token on a protected endpoint -> 401', async () => {
    const res = await request(app).get('/staff/requests');
    expect(res.status).toBe(401);
  });

  test('Scenario 4.2: housekeeping staff calling an admin endpoint -> 403', async () => {
    const staffToken = await login(
      app,
      ACCOUNTS.housekeepingA.username,
      ACCOUNTS.housekeepingA.password
    );

    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(staffToken))
      .send({ number: 101 });

    expect(res.status).toBe(403);
  });

  test('Scenario 4.3: a token edited to say admin -> 401 (bad signature)', async () => {
    // Forge a token with an admin claim but a junk signature.
    const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ role: 'admin', exp: 9999999999 })).toString('base64url');
    const forged = `${header}.${body}.tampered-signature`;

    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(forged))
      .send({ number: 101 });

    expect(res.status).toBe(401);
  });
});
