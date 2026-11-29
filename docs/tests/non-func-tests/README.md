# Non-functional tests

What kinds of non-functional tests QRest has, how each one is run, and their results. The full Software Testing Report is [`docs/testing/REPORT.md`](../../testing/REPORT.md); its sections 6 and 7 and section 9.2 give the details.

Results of the automated tests are from the CI run of `main` at commit `05d9454` (2026-11-29, GitHub Actions run 46250629031): 41 non-functional tests, **41 passed**. CI runs the same tests on every pull request against PostgreSQL 16.

## Overview

| Kind | Quality it checks | How | Where | Result |
|---|---|---|---|---|
| Security | Authentication, secret and data exposure, input handling (D4, B5, B6) | Jest through the HTTP API | `tests/nonfunctional/security.test.js`, `database.test.js` | 10 of 10 pass |
| Data integrity | Unique constraints, idempotent creation, history consistency (D4, B3) | Jest at the database and API level | `database.test.js`, `consistency.test.js` | 18 of 18 pass |
| Reliability | No duplicate work under races; the guest is never kept waiting by the AI (US-AI-04) | Jest with parallel requests | `reliability.test.js` | 3 of 3 pass |
| Performance at scale | The dashboard with 10,000 requests within 2 s (D-DASH-4) | Jest with the large seed | `dashboard-scale.test.js` | Pass: 140 ms median, 153 ms slowest |
| Configuration safety | Seed passwords and production mode (B5, B6) | Jest, runs the seed as a process | `seed.test.js` | 9 of 9 pass |
| Static security analysis | Insecure code patterns, committed secrets | Semgrep, gitleaks, SonarQube in CI | `.github/workflows/ci.yml`, [`../quality/`](../quality) | 0 Semgrep findings, 0 secrets, 0 security hotspots |
| Load and latency | Request creation, real-time delivery and dashboard under load (D3: D-RT-1, D-DASH-4, US-AI-04) | k6 against staging | `tests/load/*.k6.js`, [`results/k6/`](results/k6) | 1,025-request burst p95 1.51 s, 0 errors; real-time p95 139 ms with 50 clients; dashboard p95 770 ms for one user, **6.1 s for ten**; model probe 24 of 24 reached the model, p95 629 ms |
| Penetration | Common web vulnerabilities of the deployed app (D6) | OWASP ZAP 2.16.1 baseline (passive) scan against staging | [`results/zap/`](results/zap) | Before the fixes (2026-11-25): 0 high, 2 medium, 3 low — all HTTP security-header issues (four not set, `X-Powered-By` leaked). After (2026-11-27): 0 high, 1 medium, 1 low |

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

Run on 2026-11-25 between 02:48 and 02:56 (Turkey time) from Güney's computer, against https://qrest-api-staging.onrender.com, with k6 v1.8.2.
- The instance was woken through `/health` first, so the latencies are on a **warm** instance.
- Every run used the staging seed: 10,000 finished requests from July to September 2026.
- The raw output of each run (summary JSON and console text) is in [`results/k6/`](results/k6).

| Run | Load | Limit | Result | Verdict |
|---|---|---|---|---|
| `request-create.k6.js`, `SCENARIO=burst` | 20 virtual users for 2 min: **1,025 guest requests** | p95 < 2 s, p99 < 5 s, under 1% errors (US-AI-04) | p95 **1.51 s**, p99 1.70 s, median 709 ms; **0 errors** (1,025 of 1,025 answered 201) | pass |
| `request-create.k6.js`, `SCENARIO=probe`, after the key fix (12:04) | 24 requests in 1 min | p95 < 5 s | p95 **629 ms**, median 461 ms, slowest 1.21 s; 0 errors; **24 of 24 reached the model** (`triageSource = LLM`) | pass |
| `request-create.k6.js`, `SCENARIO=probe`, first run (02:48) | 24 requests in 1 min | p95 < 5 s | p95 348 ms; 0 errors; **0 of 23 counted reached the model**: Groq answered 401, every request used the keyword rules | pass on time; it showed the invalid key, see below |
| `dashboard.k6.js`, 1 user | 20 calls of `/dashboard/metrics` over the 10,000-request period | 2 s (D-DASH-4) | p95 **770 ms**, median 418 ms | pass |
| `dashboard.k6.js`, 10 users | 10 users calling it without a pause for 1 min (153 calls) | 2 s (D-DASH-4) | p95 **6.09 s**, median 4.0 s; 0 errors | **fail under this load**, see below |
| `realtime-socketio.k6.js` | **50 staff clients** connected to Socket.IO `/staff`; one guest request every 5 s, 12 in all | 2 s from change to delivery (D-RT-1) | **600 of 600 events delivered**; p95 **139 ms**, median 121 ms; end to end (guest submit to staff screen) p95 226 ms | pass |

**How to read it.**
- **The guest is never kept waiting.** Under a burst of 1,025 requests in two minutes, every request was confirmed, and 95% of them within 1.5 s. Real-time delivery to 50 connected staff clients is 15 times faster than its limit.
- **The model answers within the guest's limit.** With the model in the loop, every one of 24 requests was triaged by Groq, and the guest's confirmation came within 629 ms at p95 and 1.21 s at worst, against 5 s (US-AI-04, D-AI-3). That is about 330 ms more than the keyword rules, which is the cost of the model call.
- **The first probe found a configuration error, and the fallback hid it from the guest.**
  - At 02:48 the staging logs showed `Groq responded 401; falling back to rules` for every request: the Groq key in Render was not valid. The same was true of the Tigris keys (`putPhoto failed: SignatureDoesNotMatch`, found by Nisanur's photo test).
  - Güney created new keys and entered them again, and the probe was run again at 12:04 (the row above). The photo upload is re-tested after the same fix.
  - The guest never noticed, which is what US-AI-04 asks. But it also means a broken key does not show on the screen; it shows only in the logs. A start-up check that calls Groq once, or an alert on the warning, would catch it earlier. Recorded as an improvement.
  - The burst ran while the key was invalid, so it used none of Groq's daily allowance. It measures the same fallback path a guest gets when the model is rate-limited (HTTP 429).
- **The dashboard meets D-DASH-4 for one manager, not for ten managers refreshing without a pause.**
  - One user: 770 ms at p95, against the 2 s limit.
  - Ten users, each calling the heaviest query (three months, 10,000 requests and 43,952 history records) back to back: requests queue on the single free instance, whose CPU share is small, and p95 rises to 6.1 s. No request failed.

  The CI measurement (153 ms) runs the same query with no network and a full CPU, which shows the query itself is fast; the limit here is the free instance's CPU. A hotel has a few managers, not ten refreshing continuously, so this does not block the demo. Two ways to improve it:
  - a paid instance;
  - caching the period metrics for a short time.

  Both are recorded as known limits, not done for this delivery.
- **Real-time script.** The original `realtime-latency.k6.js` was a skeleton: it did not speak the Socket.IO protocol, so it could not measure anything. The run used [`results/k6/realtime-socketio.k6.js`](results/k6/realtime-socketio.k6.js), which does:
  - connect to the `/staff` namespace with `auth.accessToken`, as the web app does;
  - answer the pings;
  - time `request.created` against the request's `createdAt`.

  Abed moved it into [`tests/load/`](../../../tests/load/realtime-socketio.k6.js) in #44.
- **Staging data after the run.** About 1,060 test requests were added to room 101. Güney runs the seed again before the demo.

## Penetration test (OWASP ZAP, staging)

An OWASP ZAP **2.16.1 baseline (passive) scan**, the version approved in CLAUDE.md section 6, ran on 2026-11-25 against both the web app and the API on staging. It ran with ZAP's automation framework on Java, because Docker is not available; the plan is [`results/zap/zap-plan.yaml`](results/zap/zap-plan.yaml).
- **The scan:** a spider plus passive rules, with **no active attack**, the same as `zap-baseline.py`.
- **What it reached:** the guest and staff routes of the web app, and the API's public routes plus one protected route that answers 401 without a token.
- **Reports before the fixes (2026-11-25):** [HTML](results/zap/zap-baseline-staging.html), [Markdown](results/zap/zap-baseline-staging.md), [JSON](results/zap/zap-baseline-staging.json).
- **Reports after the fixes (2026-11-27, same plan, unchanged):** [HTML](results/zap/zap-baseline-staging-after.html), [Markdown](results/zap/zap-baseline-staging-after.md), [JSON](results/zap/zap-baseline-staging-after.json).

**Status on 2026-11-27: all five header alerts are fixed on staging** (2 medium, 3 low), checked with `curl -I`:
the web app sends `Content-Security-Policy` (with `frame-ancestors 'none'`) and `X-Frame-Options: DENY` since 2026-11-25
(Render static site settings, Güney); the API sends `Strict-Transport-Security` and `X-Content-Type-Options: nosniff` and no
`X-Powered-By` since #63 (Nisanur, merged 2026-11-26). The table below is the scan **before** the fixes; the same plan ran
again after them on 2026-11-27 (Zeynep), and both reports are kept, so the change shows ("Before and after" below).

| Risk | Alerts | Where | Decision |
|---|---|---|---|
| High | **0** | — | — |
| Medium | Content Security Policy header not set | web app | **Fixed 2026-11-25.** Was: set a `Content-Security-Policy` header on the static site (Render site settings): `default-src 'self'`, `connect-src` limited to the API and its `wss:` address, `frame-ancestors 'none'`. Owner: Güney (deployment) |
| Medium | Missing anti-clickjacking header | web app | **Fixed 2026-11-25.** Was: the same CSP `frame-ancestors 'none'`, plus `X-Frame-Options: DENY`, on the static site. Owner: Güney |
| Low | Strict-Transport-Security not set | API (10 URLs); web app (1 URL, `/robots.txt`) | **API: fixed in #63.** Was: `Strict-Transport-Security` on API answers; Render serves HTTPS only, so this hardens what is already true. Owner: Nisanur. **Web app, no change:** Render's static site already sends `Strict-Transport-Security: max-age=315360000; includeSubdomains; preload` on every page (checked with `curl -I` on 2026-11-25, `/` and `/staff/login`). The one alert is Render's own 404 answer for `/robots.txt`, which the site does not have. Found by Nisanur in the review of #59 |
| Low | `X-Powered-By: Express` | API | **Fixed in #63** (`disable('x-powered-by')` on both Express apps in `http-app.ts`, not `main.ts`). Was: it tells an attacker the framework. Owner: Nisanur |
| Low | `X-Content-Type-Options` missing | API (`/health`, `/categories`) | **Fixed in #63.** Was: `X-Content-Type-Options: nosniff` on API answers. Owner: Nisanur |
| Informational | Cache-control, "modern web application", a comment in the bundled JavaScript, "retrieved from cache" | web app, API | **Accepted:** these are notes about a single-page app behind a CDN. The bundle comment is from a library, not from QRest |

**Before and after.** The same plan (`zap-plan.yaml`, unchanged) against the same staging addresses, on 2026-11-25 and on 2026-11-27, with ZAP 2.16.1. Numbers are instances; "—" means the alert was not raised.

| Alert | Risk | Before (2026-11-25) | After (2026-11-27) | What changed |
|---|---|---|---|---|
| Content Security Policy (CSP) header not set | Medium | 5 | — | Fixed: the web app sends a `Content-Security-Policy` header |
| Missing anti-clickjacking header | Medium | 4 | — | Fixed: `frame-ancestors 'none'` and `X-Frame-Options: DENY` |
| CSP: failure to define directive with no fallback | Medium | — | 5 | **New, because the CSP now exists:** ZAP reads its content and finds no `form-action` directive, which does not fall back to `default-src`. Added on both web sites on 2026-11-28 (Render headers); ZAP was not run again, so the alert's closing is not measured. The web app's forms are sent by script to the API, so this changes nothing for users |
| `X-Powered-By: Express` | Low | 10 | — | Fixed in #63 |
| Strict-Transport-Security not set | Low | 11 (API 10, web app 1) | 1 (web app, `/robots.txt`) | API fixed in #63. The one left is Render's own 404 answer for `/robots.txt`, accepted as before (the site's real pages send HSTS) |
| `X-Content-Type-Options` missing | Low | 2 | — | Fixed in #63 |
| Suspicious comments; modern web application; cache-control; retrieved from cache | Informational | 1; 5; 7; 3 | 1; 5; 7; 3 | Unchanged, accepted as before |

| Totals (alert types) | High | Medium | Low | Informational |
|---|---|---|---|---|
| Before the fixes, 2026-11-25 | 0 | 2 | 3 | 4 |
| After the fixes, 2026-11-27 | 0 | 1 | 1 | 4 |

The authenticated active scan was not run within the delivery time; every passive-scan finding was an HTTP security-header issue (four headers not set and `X-Powered-By` leaked), and no flaw in the application's own behaviour was found.

**How to read it.**
- **The scan found no vulnerability in the application's own behaviour.** No injection, no exposed secret and no unsafe cookie, consistent with the Semgrep, gitleaks and Jest security results above.
- **Every finding is an HTTP security-header issue** — four headers not set (CSP, anti-clickjacking, HSTS, `X-Content-Type-Options`) and one leaked (`X-Powered-By`). The missing headers tell the browser to block framing, inline scripts and content sniffing, and removing `X-Powered-By` hides the framework: a second line of defence, not a hole that can be used on its own. They are fixed in the hosting settings and the API's start-up, with no new package. A header package such as `helmet` would need Güney's approval (CLAUDE.md section 6), and it is not needed for four headers.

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
k6 run -e BASE_URL=$API -e 'WS_URL=wss://qrest-api-staging.onrender.com/socket.io/?EIO=4&transport=websocket' -e ACCESS_TOKEN=<staff JWT> -e QR_TOKEN=… -e CATEGORY_ID=… tests/load/realtime-socketio.k6.js
k6 run -e BASE_URL=$API -e ACCESS_TOKEN=<mgr1 JWT> tests/load/dashboard.k6.js

# 4. ZAP baseline against the API and the web app, with ZAP 2.16.1's automation
#    framework on Java (not Docker). The plan carries both contexts (web + api),
#    the passive rules and the report, so it runs in one command:
zap.sh -cmd -autorun docs/tests/non-func-tests/results/zap/zap-plan.yaml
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
