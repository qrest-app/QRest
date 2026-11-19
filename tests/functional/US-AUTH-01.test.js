'use strict';

/**
 * US-AUTH-01 — Log in (backend-auth.md)
 *
 * Correct credentials -> 200 with access + refresh tokens; the access token
 * carries role and department. Wrong credentials -> 401 with the SAME message
 * for "wrong password" and "unknown username" (no user enumeration).
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { ACCOUNTS } = require('../support/helpers');
const { departmentId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

/** Decode a JWT payload without verifying (test inspection only). */
function decodePayload(jwt) {
  const part = String(jwt).split('.')[1];
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

describe('US-AUTH-01 Log in', () => {
  test('Scenario 1.1: correct credentials -> 200, tokens, role+department in access token', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({
        username: ACCOUNTS.housekeepingA.username,
        password: ACCOUNTS.housekeepingA.password,
      });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();

    const claims = decodePayload(res.body.accessToken);
    // CHANGED (Güney 6): claims are sub/role/departmentId (components.md 4);
    // role is uppercase as in packages/shared; department name -> departmentId.
    expect(claims.role).toBe('STAFF');
    expect(claims.departmentId).toBe(departmentId('housekeeping'));
  });

  test('Scenario 1.2a: wrong password -> 401', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.housekeepingA.username, password: 'wrong-password' });

    expect(res.status).toBe(401);
  });

  test('Scenario 1.2b: unknown username -> 401 with the SAME message as wrong password', async () => {
    const wrongPw = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.housekeepingA.username, password: 'wrong-password' });

    const unknownUser = await request(app)
      .post('/auth/login')
      .send({ username: 'no-such-user', password: 'whatever' });

    expect(unknownUser.status).toBe(401);
    // Identical message prevents username enumeration.
    expect(unknownUser.body.message).toBeDefined();
    expect(unknownUser.body.message).toBe(wrongPw.body.message);
  });
});
