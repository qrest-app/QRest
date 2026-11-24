# Non-functional tests

What kinds of non-functional tests QRest has, how each one is run, and their results. The full Software Testing Report is [`docs/testing/REPORT.md`](../../testing/REPORT.md); its sections 6 and 7 and section 9.2 give the details.

Results of the automated tests are from a full local run of `main` at commit `eea2190` (2026-11-24), with the CI settings: 39 non-functional tests, **39 passed**. CI runs the same tests on every pull request against PostgreSQL 16.

## Overview

| Kind | Quality it checks | How | Where | Result |
|---|---|---|---|---|
| Security | Authentication, secret and data exposure, input handling (D4, B5, B6) | Jest through the HTTP API | `tests/nonfunctional/security.test.js`, `database.test.js` | 10 of 10 pass |
| Data integrity | Unique constraints, idempotent creation, history consistency (D4, B3) | Jest at the database and API level | `database.test.js`, `consistency.test.js` | 18 of 18 pass |
| Reliability | No duplicate work under races; the guest is never kept waiting by the AI (US-AI-04) | Jest with parallel requests | `reliability.test.js` | 3 of 3 pass |
| Performance at scale | The dashboard with 10,000 requests within 2 s (D-DASH-4) | Jest with the large seed | `dashboard-scale.test.js` | Pass: 140 ms median, 153 ms slowest |
| Configuration safety | Seed passwords and production mode (B5, B6) | Jest, runs the seed as a process | `seed.test.js` | 7 of 7 pass |
| Static security analysis | Insecure code patterns, committed secrets | Semgrep, gitleaks, SonarQube in CI | `.github/workflows/ci.yml`, [`../quality/`](../quality) | 0 Semgrep findings, 0 secrets, 0 security hotspots |
| Load and latency | Request creation, real-time delivery and dashboard under load (D3: D-RT-1, D-DASH-4, US-AI-04) | k6 against staging | `tests/load/*.k6.js` | **Run on 2026-11-25; results below** |
| Penetration | Common web vulnerabilities of the deployed app (D6) | OWASP ZAP baseline scan against staging | `tests/pentest/` (PR #44) | **Run on 2026-11-25; results below** |

## Security (10 tests)

| Test | Result |
|---|---|
| Log-in gives the same 401 and message for an unknown username and a wrong password, so usernames cannot be guessed | pass |
| A JWT edited to the admin role is refused (401) | pass |
| Protected routes refuse requests without credentials (401) | pass |
| The QR signing key never appears in an answer | pass |
| No answer that contains a user has a password or password hash | pass |
| No answer contains a password, a hash, the idempotency key or a server secret (8 answers checked) | pass |
| A new password is stored as an Argon2id hash (US-AUTH-05 5.1) | pass |
| The room is taken from the QR token, not from a room field in the body (D-QR-2) | pass |
| SQL- or script-looking text is stored as text, not executed | pass |
| A tampered QR token is refused before any request is created (401) | pass |

## Data integrity (18 tests)

- **Unique rules at two levels.** Each unique rule of the schema is tested twice:
  - PostgreSQL refuses the second row directly (Prisma error P2002);
  - the API answers 409 and leaves exactly one row.

  The rules: one username, one room number, one rating per request, one request per room and idempotency key. Two parallel submits with the same key also leave one row.
- **Timestamp copies match the history.** For requests driven through the API (claim, release, start, complete, cancel, reassign, rate), the copies of the time columns on `Request` equal the `RequestHistory` records. One SQL check over the whole table finds 0 differences (components.md 5.1).

## Reliability (3 tests)

- A double-submitted form creates exactly one request.
- Two staff members claiming the same request at the same moment: one gets 200, the other 409, and the request has one owner.
- A request is created within 5 s even when the AI path runs (US-AI-04): the guest's confirmation never waits for the model.

## Performance at scale

`SEED_REQUESTS=10000` writes 10,000 finished requests with their full history: 43,952 history records. Measured in CI, on the warm API with no network:

| Route | Median | Slowest | Limit (D-DASH-4) |
|---|---|---|---|
| `GET /dashboard/metrics` | 140 ms | 153 ms | 2,000 ms |
| `GET /dashboard/staff` | 60 ms | 137 ms | 2,000 ms |

Details and the query plan are in REPORT section 9.2. The same data is on staging for the k6 run.

## Load and latency (k6, staging)

_Filled by Abed on 2026-11-25 from the k6 runs against https://qrest-api-staging.onrender.com, warmed through `/health` first._

| Script | Limit | Result |
|---|---|---|
| `request-create.k6.js`, burst (keyword rules) | p95 < 2 s, p99 < 5 s, under 1% errors (US-AI-04) | _pending_ |
| `request-create.k6.js`, model probe (24 per minute, under Groq's limit) | p95 < 5 s | _pending_ |
| `realtime-latency.k6.js` | 2 s from change to delivery (D-RT-1) | _pending_ |
| `dashboard.k6.js` | 2 s with 10,000 requests (D-DASH-4) | _pending_ |

## Penetration test (OWASP ZAP, staging)

_Filled by Abed on 2026-11-25:_
- the ZAP baseline scan against the web app and the API;
- the number of alerts by risk;
- for each medium or high alert: fixed, or accepted with a reason.

The raw report is kept as an artifact, not in the repository.

## How the staging checks are run

The k6 scripts and the ZAP scan read every address, token and id from environment
variables, so the run is the same anywhere; the staging password and tokens are never
written to the repository, a file or this report. (The corrected scripts and the ZAP folder
are in PR #44; merge it to `main` first, then run from `main`.) Each run starts by waking
the free Render instance:

```bash
# 0. Wake the instance (Render free plan sleeps after 15 min).
until curl -sf https://qrest-api-staging.onrender.com/health; do sleep 5; done

API=https://qrest-api-staging.onrender.com
# QR_TOKEN and CATEGORY_ID: a seeded room's QR token and an active category id.
# ACCESS tokens: log in as the seeded accounts (mgr1 / a staff account); password from the env.

# 1. Model probe FIRST (24/min, under Groq's 30/min and 1,000/day limits, so the model answers).
k6 run -e SCENARIO=probe -e BASE_URL=$API -e QR_TOKEN=… -e CATEGORY_ID=… tests/load/request-create.k6.js
# 2. Burst AFTER the probe (exceeds the limit → overflow falls back to the keyword rules).
k6 run -e SCENARIO=burst -e BASE_URL=$API -e QR_TOKEN=… -e CATEGORY_ID=… tests/load/request-create.k6.js
# 3. Real-time delivery (D-RT-1) and dashboard at scale (D-DASH-4).
k6 run -e BASE_URL=$API -e WS_URL=wss://qrest-api-staging.onrender.com -e ACCESS_TOKEN=<staff JWT> -e QR_TOKEN=… -e CATEGORY_ID=… tests/load/realtime-latency.k6.js
k6 run -e BASE_URL=$API -e ACCESS_TOKEN=<mgr1 JWT> tests/load/dashboard.k6.js

# 4. ZAP baseline against the API and the web app (needs Docker).
TARGET=$API tests/pentest/zap-baseline.sh
TARGET=https://qrest-web-staging.onrender.com tests/pentest/zap-baseline.sh
```

**Model-reach count (probe row).** The guest response does not expose `triageSource`, so
after the probe run, count the model hits with a manager token:
`GET /staff/requests` (or `GET /requests/:id` per created request) and count
`triageSource === 'LLM'` in the probe's time window. State that number in the probe row above.

## How to read these results

- **The automated non-functional tests all pass, and they run on every pull request.** A regression in security, data integrity or reliability blocks the merge, like a functional failure.
- **Where the limits come from.** The design decisions set them: 2 s for the dashboard and for real-time, 5 s for the guest's confirmation.
  - The CI figures are far below the limits (153 ms against 2,000 ms). They are measured without network or load.
  - The staging k6 run adds both, on Render's free plan. Its numbers will be higher, and they are the realistic ones.
- **The free plan affects the numbers in two ways.**
  - The staging API sleeps after 15 minutes without traffic. The first request after that waits about a minute, so k6 runs start after `/health` answers, and the latencies are measured on a warm instance.
  - Groq's free plan allows 30 model calls a minute and 1,000 a day. A load burst therefore measures the keyword-rule fallback, which is the path a guest gets when the model is busy. The slow model probe measures the model itself.
