/**
 * k6 load test — guest request creation latency.
 *
 * Non-functional target: US-AI-04 scenario 4.3 — the guest's confirmation
 * arrives within 5 seconds regardless of the AI model's state. Under load we
 * hold the 95th percentile well under that bound.
 *
 * NOT RUNNABLE until the backend exists and BASE_URL points at it. This is the
 * k6 skeleton (the charter names k6 as the load-testing tool, owned by QA).
 *
 *   Run:  k6 run -e BASE_URL=https://staging.qrest.example tests/load/request-create.k6.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
// A valid room QR token for the test room, injected at run time so no secret is
// committed. Generate it in staging and pass with -e QR_TOKEN=...
const QR_TOKEN = __ENV.QR_TOKEN || 'REPLACE_WITH_A_VALID_STAGING_TOKEN';

export const options = {
  scenarios: {
    steady_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 20 },
        { duration: '1m', target: 20 },
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    // US-AI-04 s4.3: confirmation within 5s. We hold p95 under 2s and p99 under 5s.
    http_req_duration: ['p(95)<2000', 'p(99)<5000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const res = http.post(
    `${BASE_URL}/g/${QR_TOKEN}/requests`,
    JSON.stringify({ category: 'housekeeping', description: 'Extra towels please' }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(res, {
    'status is 201': (r) => r.status === 201,
    'responded within 5s': (r) => r.timings.duration < 5000,
  });

  sleep(1);
}
