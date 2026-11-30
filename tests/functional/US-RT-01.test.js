'use strict';

/**
 * US-RT-01 — See new requests without refreshing (backend-realtime.md)
 *
 * Staff receive "request created" events for their own department within 2s;
 * not for other departments; managers receive all.
 *
 * Event DELIVERY over Socket.IO cannot be exercised with Supertest (no HTTP
 * request/response; it needs a live server + a Socket.IO client and timing).
 * These are marked as todo and owned by a realtime integration test
 * (socket.io-client against a booted server) and verified under load by k6
 * (tests/load/realtime-socketio.k6.js) for the 2-second target (D-RT-1).
 */

describe('US-RT-01 See new requests without refreshing (realtime delivery)', () => {
  test.todo('Scenario 1.1: housekeeping staff receive a "request created" event within 2s — socket.io-client integration test');
  test.todo('Scenario 1.2: a technical staff member receives no event for a housekeeping request — socket.io-client integration test');
  test.todo('Scenario 1.3: a manager receives the event for a request in any department — socket.io-client integration test');
});
