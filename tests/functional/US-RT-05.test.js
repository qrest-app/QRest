'use strict';

/**
 * US-RT-05 — Only identified clients may listen (backend-realtime.md)
 *
 * A Socket.IO connection without a valid access token is refused (5.1). A guest
 * SSE stream opened with an invalid QR token -> HTTP 401 (5.2).
 *
 * 5.2 is a plain HTTP request and IS testable with Supertest (asserted below).
 * 5.1 is a Socket.IO handshake rejection — owned by a socket.io-client test.
 *
 * FAIL-BY-DESIGN against the empty stub (the SSE endpoint returns empty 200).
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { GARBAGE_TOKEN } = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-RT-05 Only identified clients may listen', () => {
  // 5.1 is a websocket handshake concern, not an HTTP round-trip.
  test.todo('Scenario 5.1: a Socket.IO connection with no/expired access token is refused — socket.io-client integration test');

  test('Scenario 5.2: guest SSE stream with an invalid QR token -> HTTP 401', async () => {
    const res = await request(app).get(`/g/${GARBAGE_TOKEN}/stream`);
    expect(res.status).toBe(401);
  });
});
