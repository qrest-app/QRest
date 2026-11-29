/**
 * k6 load test — manager dashboard latency on a large dataset.
 *
 * Non-functional target: manager-dashboard.md D-DASH-4 — the dashboard answers
 * within 2 seconds for a period holding up to 10,000 requests.
 *
 * Precondition: the dataset for the queried period must contain ~10k requests
 * (Zeynep's seed, tasks 7 and 10). Base URL and token come from the environment,
 * so the same script runs local and against staging:
 *
 *   k6 run -e BASE_URL=... -e ACCESS_TOKEN=<manager JWT> tests/load/dashboard.k6.js
 *
 * Before a staging run, wake the Render free instance first (open BASE_URL +
 * "/health" until {"status":"ok"}); the report notes latencies are on a warm
 * instance (CLAUDE.md, staging decisions).
 */

import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN || 'REPLACE_WITH_A_MANAGER_ACCESS_TOKEN';

export const options = {
  vus: 10,
  duration: '1m',
  thresholds: {
    // D-DASH-4: within 2 seconds over a 10k-request period.
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const res = http.get(
    `${BASE_URL}/dashboard/metrics?from=2026-07-01&to=2026-09-30`,
    { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } }
  );

  check(res, {
    'status is 200': (r) => r.status === 200,
    'answered within 2s': (r) => r.timings.duration < 2000,
  });
}
