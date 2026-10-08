'use strict';

/**
 * US-RT-04 — Follow my request live (backend-realtime.md)
 *
 * A guest's SSE stream for room 101 receives status changes of room 101 within
 * 2s; a room 102 change delivers nothing to the room 101 stream.
 *
 * SSE delivery and timing need a live server and an EventSource client — owned
 * by an SSE integration test; latency verified by k6.
 */

describe('US-RT-04 Follow my request live (SSE delivery)', () => {
  test.todo('Scenario 4.1: a room 101 status change reaches the room 101 SSE stream within 2s — EventSource integration test');
  test.todo('Scenario 4.2: a room 102 change delivers nothing to the room 101 stream — EventSource integration test');
});
