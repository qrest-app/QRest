'use strict';

/**
 * Shared test helpers and fixtures for the QRest functional suite.
 *
 * These helpers belong to the TESTS, not to the product. They let each test
 * build the inputs a user story talks about (a valid QR token, a tampered one,
 * a login, a seeded request) without duplicating the mechanics in every file.
 *
 * The token builder here uses a fixed TEST secret so a test can construct a
 * "valid" and an "invalid" token deterministically. The real backend has its
 * own secret; when the product is implemented, point TEST_QR_SECRET at the same
 * value the test environment configures (e.g. process.env.QR_SECRET) so these
 * fixtures line up with real verification.
 */

const crypto = require('crypto');
const request = require('supertest');

const TEST_QR_SECRET =
  process.env.QR_SECRET || 'test-qr-secret-do-not-use-in-production';

/** Build a valid HMAC-signed QR token for a room (test fixture). */
function makeValidToken(roomNumber, secret = TEST_QR_SECRET) {
  const payload = Buffer.from(String(roomNumber)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

/** Take a valid token and swap the room id, leaving the old signature (US-QR scenario 1.2). */
function tamperRoom(token, newRoomNumber) {
  const sig = token.split('.')[1];
  const payload = Buffer.from(String(newRoomNumber)).toString('base64url');
  return `${payload}.${sig}`;
}

/** A token signed with the wrong key (US-QR scenario 1.3). */
function makeForeignKeyToken(roomNumber) {
  return makeValidToken(roomNumber, 'a-completely-different-secret');
}

/** A string that is not a token at all (US-QR scenario 1.3). */
const GARBAGE_TOKEN = 'not-a-real-token';

/**
 * Log in and return the access token. Returns undefined against the current
 * stub (login is not implemented) — callers use this so that, once auth works,
 * the same helper yields a real token with no test change.
 */
async function login(app, username, password) {
  const res = await request(app)
    .post('/auth/login')
    .send({ username, password });
  return res.body && res.body.accessToken;
}

/** Authorization header builder. */
function bearer(token) {
  return token ? `Bearer ${token}` : '';
}

/** Seed accounts the stories reference, by role/department. For the real suite
 *  these map to seed data; here they are just the identifiers tests use. */
const ACCOUNTS = {
  admin: { username: 'admin1', password: 'pw-admin', role: 'admin' },
  manager: { username: 'mgr1', password: 'pw-mgr', role: 'manager' },
  housekeepingA: { username: 'hkA', password: 'pw-hkA', role: 'staff', department: 'housekeeping' },
  housekeepingB: { username: 'hkB', password: 'pw-hkB', role: 'staff', department: 'housekeeping' },
  technicalA: { username: 'techA', password: 'pw-techA', role: 'staff', department: 'technical' },
};

module.exports = {
  TEST_QR_SECRET,
  makeValidToken,
  tamperRoom,
  makeForeignKeyToken,
  GARBAGE_TOKEN,
  login,
  bearer,
  ACCOUNTS,
};
