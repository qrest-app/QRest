/**
 * k6 load test — guest request creation latency (D3).
 *
 * Non-functional target: US-AI-04 scenario 4.3 — the guest's confirmation
 * arrives within 5 seconds regardless of the AI model's state. Under load we
 * hold the 95th percentile well under that bound.
 *
 * Runnable against a running API. The base URL and the secrets come from the
 * environment, so the same script runs against a local API and against staging
 * (only the address changes):
 *
 *   Local:   k6 run -e BASE_URL=http://localhost:3000 \
 *                   -e QR_TOKEN=<token> -e CATEGORY_ID=<uuid> tests/load/request-create.k6.js
 *   Staging: k6 run -e BASE_URL=https://qrest-api-staging.onrender.com \
 *                   -e QR_TOKEN=<token> -e CATEGORY_ID=<uuid> tests/load/request-create.k6.js
 *
 * Before a staging run: the Render free instance sleeps after 15 min idle and
 * needs ~1 min to wake, so open BASE_URL + "/health" and wait for
 * {"status":"ok"} first; the report states that latencies are measured on a
 * warm instance (CLAUDE.md, staging decisions).
 *
 * Model vs rules (Groq free plan, 30 requests/min; CLAUDE.md, Groq section):
 *  - The `steady_load` scenario sends far more than 30 req/min, so once the
 *    per-minute cap is hit the API gets HTTP 429 from Groq and falls back to the
 *    keyword rules. That is the point of US-AI-04 (the guest never waits), but it
 *    means this scenario measures the FALLBACK path, not the model.
 *  - The `model_path_probe` scenario runs afterwards at 24 req/min (under the
 *    cap) so its requests actually reach the model; its latency is tagged
 *    `path:model` and reported separately. The report says which numbers are
 *    the model and which the rules.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
// A valid room QR token and an active category id, injected at run time so no
// secret or environment-specific id is committed. Generate/seed them per env.
const QR_TOKEN = __ENV.QR_TOKEN || 'REPLACE_WITH_A_VALID_QR_TOKEN';
const CATEGORY_ID = __ENV.CATEGORY_ID || 'REPLACE_WITH_AN_ACTIVE_CATEGORY_UUID';

export const options = {
  scenarios: {
    // Burst load: proves the guest confirmation stays fast even when the model
    // is rate-limited into the fallback.
    steady_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 20 },
        { duration: '1m', target: 20 },
        { duration: '30s', target: 0 },
      ],
      tags: { path: 'rules' },
    },
    // Low rate (24/min < 30/min cap) so the model actually answers; starts after
    // the burst so the two never share the per-minute budget.
    model_path_probe: {
      executor: 'constant-arrival-rate',
      rate: 24,
      timeUnit: '1m',
      duration: '1m',
      preAllocatedVUs: 5,
      startTime: '2m15s',
      tags: { path: 'model' },
    },
  },
  thresholds: {
    // US-AI-04 s4.3: confirmation within 5s. We hold p95 under 2s and p99 under 5s.
    http_req_duration: ['p(95)<2000', 'p(99)<5000'],
    'http_req_duration{path:model}': ['p(95)<5000'], // model path: still within the 5s guest bound
    http_req_failed: ['rate<0.01'],
  },
};

function createRequest() {
  const res = http.post(
    `${BASE_URL}/g/${QR_TOKEN}/requests`,
    // Design contract (CLAUDE.md section 5): the body carries `categoryId`, never
    // a category name. `description` is the free text the guest types.
    JSON.stringify({ categoryId: CATEGORY_ID, description: 'Extra towels please' }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(res, {
    'status is 201': (r) => r.status === 201,
    'responded within 5s': (r) => r.timings.duration < 5000,
  });
  return res;
}

export default function () {
  createRequest();
  sleep(1);
}
