'use strict';

/**
 * US-ADMIN-01 — Manage rooms (hotel-administration.md)
 *
 * Add a room (then a QR can be generated). Duplicate room number -> 409.
 * Remove a room: its QR token stops resolving, but its past requests still count.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS, makeValidToken } = require('../support/helpers');
const { createRoom, createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-ADMIN-01 Manage rooms', () => {
  // CHANGED (Güney 4,8): 1.1 adds a room NOT in the seed ("201"); roomNumber is a string.
  test('Scenario 1.1: add room 201 -> created and a QR can be generated', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);

    const add = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(admin))
      .send({ roomNumber: '201' });
    expect(add.status).toBe(201);

    const qr = await request(app)
      .post('/admin/rooms/201/qr')
      .set('Authorization', bearer(admin));
    expect(qr.status).toBe(200);
    expect(qr.body.qrToken).toBeDefined();
  });

  // CHANGED (Güney 4,8): 1.2 keeps "101" (seeded) and expects 409.
  test('Scenario 1.2: adding an existing room number -> 409, no second room', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(admin))
      .send({ roomNumber: '101' }); // already exists in seed

    expect(res.status).toBe(409);
  });

  // CHANGED (Güney 1,2): destructive test uses its OWN room, never seed data; no ?seed= query.
  test('Scenario 1.3: remove a room -> its QR no longer resolves, past requests remain', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
    await createRoom('301');
    await createRequest({ roomNumber: '301', status: 'DONE', assignee: 'hkA' });

    const del = await request(app)
      .delete('/admin/rooms/301')
      .set('Authorization', bearer(admin));
    expect(del.status).toBe(200);

    // Its token is no longer accepted (ties to US-QR-01 scenario 1.4).
    const token = makeValidToken('301');
    const resolve = await request(app).get(`/g/${token}/resolve`);
    expect(resolve.status).toBe(401);

    // Its past request still counts on the dashboard.
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const metrics = await request(app)
      .get('/dashboard/metrics')
      .set('Authorization', bearer(mgr));
    expect(metrics.status).toBe(200);
    expect(metrics.body.totalRequests).toBeGreaterThan(0);
  });
});
