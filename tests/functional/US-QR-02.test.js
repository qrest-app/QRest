'use strict';

/**
 * US-QR-02 — Act only for my own room (backend-qr-access.md)
 *
 * The room comes from the token, never the body (D-QR-2). A guest sees only
 * their room's requests, open requests always, finished ones for 24h (D-QR-3).
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken } = require('../support/helpers');
const { createRequest, categoryId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

const HOURS = 60 * 60 * 1000;

describe('US-QR-02 Act only for my own room', () => {
  test('Scenario 2.1: room comes from the token, not the body', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ room: '102', categoryId: categoryId('housekeeping'), description: 'Towels please' });

    expect(res.status).toBe(201);
    // The created request must belong to room 101 (from token), never 102 (body).
    // CHANGED (Güney 8): room numbers are strings.
    expect(res.body).toMatchObject({ room: '101' });
  });

  test('Scenario 2.2: only my room\'s requests are returned', async () => {
    const token101 = makeValidToken(101);
    // Room 101 has at least one open request.
    await createRequest({ roomNumber: '101', status: 'CREATED' });

    const res = await request(app).get(`/g/${token101}/requests`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.requests)).toBe(true);
    // Every returned request must be room 101's. (Positive check so an empty
    // stub body cannot pass this by vacuous truth — we require the list to exist
    // AND to contain only room 101.)
    expect(res.body.requests.length).toBeGreaterThan(0);
    for (const r of res.body.requests) {
      // CHANGED (Güney 8): room numbers are strings.
      expect(r.room).toBe('101');
    }
  });

  test('Scenario 2.3: finished >24h ago is hidden from the list and 403 by id (D-QR-3)', async () => {
    const token101 = makeValidToken(101);
    // A finished (DONE) room-101 request completed more than 24h ago.
    const { id: oldFinishedId } = await createRequest({
      roomNumber: '101', status: 'DONE', assignee: 'hkA',
      createdAt: new Date(Date.now() - 25 * HOURS),
    });

    const listRes = await request(app).get(`/g/${token101}/requests`);
    expect(listRes.status).toBe(200);
    expect((listRes.body.requests || []).map((r) => r.id)).not.toContain(oldFinishedId);

    const byId = await request(app).get(`/g/${token101}/requests/${oldFinishedId}`);
    expect(byId.status).toBe(403);
  });

  test('Scenario 2.4: open request older than 24h stays visible', async () => {
    const token101 = makeValidToken(101);
    // An open (CREATED) room-101 request older than 24h.
    const { id: openOldId } = await createRequest({
      roomNumber: '101', status: 'CREATED',
      createdAt: new Date(Date.now() - 25 * HOURS),
    });

    const res = await request(app).get(`/g/${token101}/requests`);
    expect(res.status).toBe(200);
    expect((res.body.requests || []).map((r) => r.id)).toContain(openOldId);
  });
});
