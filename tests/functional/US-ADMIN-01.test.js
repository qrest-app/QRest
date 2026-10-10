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

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-ADMIN-01 Manage rooms', () => {
  test('Scenario 1.1: add room 101 -> created and a QR can be generated', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);

    const add = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(admin))
      .send({ number: 101 });
    expect(add.status).toBe(201);

    const qr = await request(app)
      .post('/admin/rooms/101/qr')
      .set('Authorization', bearer(admin));
    expect(qr.status).toBe(200);
    expect(qr.body.qrToken).toBeDefined();
  });

  test('Scenario 1.2: adding an existing room number -> 409, no second room', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(admin))
      .send({ number: 101 }); // already exists in seed

    expect(res.status).toBe(409);
  });

  test('Scenario 1.3: remove a room -> its QR no longer resolves, past requests remain', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);

    const del = await request(app)
      .delete('/admin/rooms/101')
      .set('Authorization', bearer(admin));
    expect(del.status).toBe(200);

    // Its token is no longer accepted (ties to US-QR-01 scenario 1.4).
    const token = makeValidToken(101);
    const resolve = await request(app).get(`/g/${token}/resolve`);
    expect(resolve.status).toBe(401);

    // Its past requests still count on the dashboard.
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const metrics = await request(app)
      .get('/dashboard/metrics?seed=room101-had-requests')
      .set('Authorization', bearer(mgr));
    expect(metrics.status).toBe(200);
    expect(metrics.body.totalRequests).toBeGreaterThan(0);
  });
});
