'use strict';

/**
 * US-QR-01 — Open the guest interface by scanning (backend-qr-access.md)
 *
 * As a guest, I want to scan the QR code in my room and start immediately,
 * so that I can make a request without an account or an app.
 *
 * FAIL-BY-DESIGN: the backend is not implemented. Each scenario asserts the
 * behaviour the story requires; against the empty stub these assertions fail.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const {
  makeValidToken,
  tamperRoom,
  makeForeignKeyToken,
  GARBAGE_TOKEN,
} = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-QR-01 Open the guest interface by scanning', () => {
  test('Scenario 1.1: valid token resolves to its room (HTTP 200, room 101)', async () => {
    const token = makeValidToken(101);
    const res = await request(app).get(`/g/${token}/resolve`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ room: '101' });
  });

  test('Scenario 1.2: room identifier changed -> HTTP 401', async () => {
    const good = makeValidToken(101);
    const tampered = tamperRoom(good, 102); // keep old signature
    const res = await request(app).get(`/g/${tampered}/resolve`);

    expect(res.status).toBe(401);
  });

  test('Scenario 1.3: forged (wrong-key) token -> HTTP 401', async () => {
    const forged = makeForeignKeyToken(101);
    const res = await request(app).get(`/g/${forged}/resolve`);

    expect(res.status).toBe(401);
  });

  test('Scenario 1.3b: malformed string that is not a token -> HTTP 401', async () => {
    const res = await request(app).get(`/g/${GARBAGE_TOKEN}/resolve`);

    expect(res.status).toBe(401);
  });

  test('Scenario 1.4: correctly signed token for a removed room -> HTTP 401', async () => {
    // A valid signature, but the room was deleted by an admin (US-ADMIN-01 s1.3).
    const token = makeValidToken(999); // 999 assumed removed/never existing in seed
    const res = await request(app).get(`/g/${token}/resolve`);

    expect(res.status).toBe(401);
  });
});
