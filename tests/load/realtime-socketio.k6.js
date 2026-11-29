/**
 * k6: real-time delivery latency over the staff Socket.IO channel (D-RT-1: a change
 * reaches a connected client within 2 s, with up to 50 connected staff clients).
 *
 * Speaks the Socket.IO v4 protocol over a plain WebSocket (Engine.IO v4):
 *   server "0{...}" (open)  ->  client "40/staff,{"accessToken":"..."}" (namespace connect
 *   with the same auth.accessToken the web app sends)  ->  server "40/staff,{...}";
 *   server ping "2" -> client pong "3"; events arrive as "42/staff,["request.created",{...}]".
 *
 * 50 VUs stay connected as one housekeeping staff member (same department as the
 * request's category). VU 1 creates a guest request every 5 s. Every client records
 *   event_delivery_ms = arrival time - request.createdAt (server clock),
 * and VU 1 also records end_to_end_ms = arrival on its own socket - just before its POST
 * (local clock only, includes the request creation itself).
 *
 * Env: BASE_URL, WS_URL (wss://.../socket.io/?EIO=4&transport=websocket),
 *      ACCESS_TOKEN (staff JWT), QR_TOKEN, CATEGORY_ID. Never put them in the file.
 */
import ws from 'k6/ws';
import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL;
const WS_URL = __ENV.WS_URL;
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN;
const QR_TOKEN = __ENV.QR_TOKEN;
const CATEGORY_ID = __ENV.CATEGORY_ID;

const delivery = new Trend('event_delivery_ms', true);
const endToEnd = new Trend('end_to_end_ms', true);
const received = new Counter('events_received');
const connected = new Counter('namespace_connected');

export const options = {
  scenarios: {
    listeners: { executor: 'per-vu-iterations', vus: 50, iterations: 1, maxDuration: '2m' },
  },
  thresholds: {
    event_delivery_ms: ['p(95)<2000'],
  },
};

export default function () {
  const sent = {};
  const res = ws.connect(WS_URL, {}, function (socket) {
    socket.on('message', function (msg) {
      if (msg.startsWith('0')) {
        socket.send(`40/staff,${JSON.stringify({ accessToken: ACCESS_TOKEN })}`);
      } else if (msg === '2') {
        socket.send('3');
      } else if (msg.startsWith('40/staff')) {
        connected.add(1);
      } else if (msg.startsWith('42/staff,')) {
        const now = Date.now();
        const [event, payload] = JSON.parse(msg.slice('42/staff,'.length));
        if (event !== 'request.created' || !payload || !payload.request) return;
        const r = payload.request;
        received.add(1);
        delivery.add(now - new Date(r.createdAt).getTime());
        if (__VU === 1 && sent[r.description]) endToEnd.add(now - sent[r.description]);
      }
    });

    if (__VU === 1) {
      let n = 0;
      // Start after the others have connected; then one request every 5 s.
      socket.setTimeout(function () {
        socket.setInterval(function () {
          if (n >= 12) return;
          n += 1;
          const description = `k6 realtime ${Date.now()}-${n}`;
          sent[description] = Date.now();
          http.post(`${BASE_URL}/g/${QR_TOKEN}/requests`, JSON.stringify({ categoryId: CATEGORY_ID, description }), {
            headers: { 'Content-Type': 'application/json' },
          });
        }, 5000);
      }, 10000);
    }

    socket.setTimeout(function () {
      socket.close();
    }, 80000);
  });
  check(res, { 'websocket upgraded (101)': (r) => r && r.status === 101 });
}
