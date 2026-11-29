'use strict';

/**
 * US-RT-02 — See what my colleagues do (backend-realtime.md)
 *
 * When one staff member claims a request, another connected staff member of the
 * same department receives a "request updated" event (new status + owner) within 2s.
 *
 * Realtime delivery — owned by a socket.io-client integration test; latency
 * verified by k6 (tests/load/realtime-socketio.k6.js).
 */

describe('US-RT-02 See what my colleagues do (realtime delivery)', () => {
  test.todo('Scenario 2.1: a colleague\'s claim broadcasts "request updated" (status+owner) within 2s — socket.io-client integration test');
});
