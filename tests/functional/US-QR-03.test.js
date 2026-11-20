'use strict';

/**
 * US-QR-03 — Generate the QR token of a room (backend-qr-access.md)
 *
 * An admin generates a room's QR token; it must resolve back to that room.
 * A non-admin is rejected with 403.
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

describe('US-QR-03 Generate the QR token of a room', () => {
  test('Scenario 3.1: admin-generated token resolves to room 101', async () => {
    const adminToken = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);

    const gen = await request(app)
      .post('/admin/rooms/101/qr')
      .set('Authorization', bearer(adminToken));
    expect(gen.status).toBe(200);
    expect(gen.body.qrToken).toBeDefined();

    // The generated token must resolve to room 101 (ties back to US-QR-01 s1.1).
    const resolve = await request(app).get(`/g/${gen.body.qrToken}/resolve`);
    expect(resolve.status).toBe(200);
    expect(resolve.body).toMatchObject({ room: '101' });
  });

  test('Scenario 3.2: a staff member requesting a QR token -> HTTP 403', async () => {
    const staffToken = await login(
      app,
      ACCOUNTS.housekeepingA.username,
      ACCOUNTS.housekeepingA.password
    );

    const res = await request(app)
      .post('/admin/rooms/101/qr')
      .set('Authorization', bearer(staffToken));

    expect(res.status).toBe(403);
  });
});
