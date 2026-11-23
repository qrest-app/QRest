/**
 * k6 load test — real-time event delivery latency.
 *
 * Non-functional target: backend-realtime.md D-RT-1 — a status change reaches a
 * connected client within 2 seconds, with up to 50 connected staff clients.
 *
 * This measures the staff Socket.IO channel. It holds 50 connected clients, has
 * one of them trigger a change via REST, and records how long the others take to
 * receive the event.
 *
 * Needs the k6 websockets module (k6/experimental/websockets or xk6-websockets)
 * matching how Socket.IO is exposed; wire the handshake to the real server.
 * Base URL and secrets come from the environment, so the same script runs local
 * and against staging (only the address changes):
 *
 *   k6 run -e BASE_URL=... -e WS_URL=... -e ACCESS_TOKEN=<staff JWT> \
 *          -e QR_TOKEN=<token> -e CATEGORY_ID=<uuid> tests/load/realtime-latency.k6.js
 *
 * Before a staging run, wake the Render free instance first (open BASE_URL +
 * "/health" until {"status":"ok"}); the report notes latencies are on a warm
 * instance (CLAUDE.md, staging decisions).
 */

import ws from 'k6/ws';
import http from 'k6/http';
import { check } from 'k6';
import { Trend } from 'k6/metrics';

const WS_URL = __ENV.WS_URL || 'ws://localhost:3000/socket.io/?EIO=4&transport=websocket';
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN || 'REPLACE_WITH_A_STAFF_ACCESS_TOKEN';
const QR_TOKEN = __ENV.QR_TOKEN || 'REPLACE_WITH_A_VALID_QR_TOKEN';
const CATEGORY_ID = __ENV.CATEGORY_ID || 'REPLACE_WITH_AN_ACTIVE_CATEGORY_UUID';

const eventLatency = new Trend('event_delivery_ms', true);

export const options = {
  vus: 50, // D-RT-1: up to 50 connected staff clients
  duration: '1m',
  thresholds: {
    // D-RT-1: event delivered within 2 seconds.
    event_delivery_ms: ['p(95)<2000'],
  },
};

export default function () {
  const res = ws.connect(WS_URL, { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } }, function (socket) {
    socket.on('open', function () {
      // One virtual user triggers a change; all listen. Record arrival time.
      if (__VU === 1) {
        const t0 = Date.now();
        // Design contract (CLAUDE.md section 5): the body carries `categoryId`,
        // never a category name.
        http.post(
          `${BASE_URL}/g/${QR_TOKEN}/requests`,
          JSON.stringify({ categoryId: CATEGORY_ID, description: 'load-test trigger', _t0: t0 }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
    });

    socket.on('message', function (msg) {
      // The real event should carry the server timestamp of the change; compute
      // delivery latency from it. Placeholder parsing until the event shape is set.
      try {
        const evt = JSON.parse(msg);
        if (evt && evt.occurredAt) {
          eventLatency.add(Date.now() - new Date(evt.occurredAt).getTime());
        }
      } catch (_e) {
        // ignore non-JSON socket.io framing in this skeleton
      }
    });

    socket.setTimeout(function () {
      socket.close();
    }, 5000);
  });

  check(res, { 'ws handshake status is 101': (r) => r && r.status === 101 });
}
