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
 * Two scenarios, picked by SCENARIO, run as SEPARATE runs (Güney review, #44):
 *
 *   SCENARIO=probe  (default)  24 req/min for 1 min — under Groq's 30/min cap so
 *                              the model actually answers. Run this FIRST.
 *   SCENARIO=burst             ~2,000 requests in 2 min — exceeds the rate limit,
 *                              so the overflow gets HTTP 429 and falls back to the
 *                              keyword rules (that is the point of US-AI-04: the
 *                              guest never waits). Run this AFTER the probe.
 *
 * Why separate runs: the Groq free plan also has a **per-day** limit (1,000
 * requests/day; CLAUDE.md, Groq section). The burst alone can use the whole daily
 * budget, after which the probe would only reach the rules again. So the probe
 * runs on its own, before the burst (or on another day). Example:
 *
 *   k6 run -e SCENARIO=probe -e BASE_URL=... -e QR_TOKEN=... -e CATEGORY_ID=... tests/load/request-create.k6.js
 *   k6 run -e SCENARIO=burst -e BASE_URL=... -e QR_TOKEN=... -e CATEGORY_ID=... tests/load/request-create.k6.js
 *
 * How many probe requests really reached the model: the GUEST response does not
 * carry `triageSource` (only the staff view does, request-json.ts). So after the
 * probe run, count it with a staff/manager token:
 *   GET /staff/requests  (filter to the probe window) and count triageSource === 'LLM',
 *   or GET /requests/:id per created request.
 * The token comes from an environment variable, never from this file. For the
 * report the count may be done by hand; the number stated must be right.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
// A valid room QR token and an active category id, injected at run time so no
// secret or environment-specific id is committed. Generate/seed them per env.
const QR_TOKEN = __ENV.QR_TOKEN || 'REPLACE_WITH_A_VALID_QR_TOKEN';
const CATEGORY_ID = __ENV.CATEGORY_ID || 'REPLACE_WITH_AN_ACTIVE_CATEGORY_UUID';
const SCENARIO = (__ENV.SCENARIO || 'probe').toLowerCase();

const SCENARIOS = {
  probe: {
    executor: 'constant-arrival-rate',
    rate: 24, // < Groq's 30/min cap, so the model answers
    timeUnit: '1m',
    duration: '1m',
    preAllocatedVUs: 5,
    tags: { path: 'model' },
  },
  burst: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 20 },
      { duration: '1m', target: 20 },
      { duration: '30s', target: 0 },
    ],
    tags: { path: 'rules' },
  },
};

if (!SCENARIOS[SCENARIO]) {
  throw new Error(`SCENARIO must be "probe" or "burst", not "${SCENARIO}"`);
}

export const options = {
  // One scenario per run, so the burst never consumes the probe's model budget.
  scenarios: { [SCENARIO]: SCENARIOS[SCENARIO] },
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
  // The model-vs-rules split is counted afterwards with a staff token (see header);
  // the guest response does not expose triageSource.
  return res;
}

export default function () {
  createRequest();
  sleep(1);
}
