# Software Testing Report

| | |
|---|---|
| Course | CMPE 331 Software Engineering Concepts, Fall 2026-2027 |
| Project | QRest |
| Team | Güney Tepeli, Nisanur Kaptan, Nehir Artut, Azra Bilgili, Zeynep Nil Aksoylu, Abed Bikbachi |
| Repository | https://github.com/Guney-Tepeli/QRest |
| Branch | `docs/testing-report` |
| Date | 22.11.2026 |

This report gathers the software testing artifacts of QRest (Issue #15, items D1–D8).
It does not repeat the tests; each section summarises one kind of testing and links
to the files in the repository. It is the shared deliverable for D7: the sections
in [§9 Results by module](#9-results-by-module) are written by each module's owner.

> **Status: skeleton.** This file sets the structure and fills the parts that do
> not depend on the staging deployment (test strategy, TDD evidence, the current
> test inventory). Sections marked _“to be written by <name>”_ are filled by their
> owner in their own pull request once this skeleton is merged. The performance,
> penetration and end-to-end sections are filled in step 5, after staging is live.

## 1. Introduction

QRest is a web application for hotel service requests: a guest scans the QR code in
the room and creates a request in the browser, with no app and no login; staff see
it in real time; managers see a dashboard. The full description is in the
[Project Charter](../CHARTER.MD); the architecture is in
[`docs/design/arch/components.md`](../design/arch/components.md).

Testing follows the project's test-first approach: the acceptance tests were written
before the code and act as the executable acceptance criteria (§2). This report
records what is tested, with which tools, and the results per module.

### What this deliverable contains

| Artifact | Location | Owner |
|---|---|---|
| Acceptance / functional tests, one file per user story | [`tests/functional/`](../../tests/functional), [`tests/frontend/`](../../tests/frontend) | Abed |
| Non-functional tests: security, reliability, database | [`tests/nonfunctional/`](../../tests/nonfunctional) | Abed, Zeynep (database) |
| Load test scripts (k6) | [`tests/load/`](../../tests/load) | Abed |
| Fixtures and per-test database isolation | [`tests/support/`](../../tests/support) | Abed |
| Expected-failures list and its checker | [`ci/`](../../ci) | Güney, Abed |
| This report | `docs/testing/REPORT.md` | Abed (skeleton); each owner for §9 |

### Summary in numbers

| | |
|---|---|
| User-story test files (one per story) | 62 (53 backend in `tests/functional/`, 9 frontend in `tests/frontend/`) |
| Non-functional test files | 2 Jest (`security`, `reliability`) + database tests (PR #22) |
| Load scripts (k6) | 3 |
| Tests still failing by design (`ci/expected-failures.json`) | 14, down from 150 at the start of the code phase |

## 2. Test strategy and TDD evidence (D8)

QRest was built test-first. The full acceptance suite — one test file per user story,
written as Given/When/Then scenarios — was committed **before** the implementation, in
**PR #2 (merged 2026-10-08)**, where every test failed "by design" against empty stubs.

The `ci/expected-failures.json` list is the mechanism that keeps this honest: CI fails
if a test that is **not** on the list fails, **and** if a test **on** the list now
passes. So as each feature lands, its tests must be removed from the list in the same
pull request (`node ci/check-expected-failures.js jest-results.json --write`). The list
is therefore a running record of TDD progress.

| Milestone | Tests still failing by design | Evidence |
|---|---|---|
| PR #2 — acceptance suite before code | 150 | PR #2 (2026-10-08) |
| After schema, backend core, triage, fixtures, field-name fixes | 14 | PRs #8, #9, #10, #13, #14, #22 |

The shrink from 150 to 14 is visible in the git history of `ci/expected-failures.json`.
The remaining 14 are tracked in §2.1 and are being closed under Issue #15 task 5b.

### 2.1 Remaining expected failures

_To be completed as the list is reduced._ Of the 14 remaining entries, several fail
because the **test** uses an old field name or an outdated expectation rather than
because the **code** is wrong; these are corrected (the test is brought in line with
the design contract in [CLAUDE.md §5](../../CLAUDE.md)) and removed from the list, with
the cause of each change recorded in the pull request. The rest wait on features still
in progress (e.g. the CI/CD deploy jobs).

## 3. Test types and coverage of the requirements

| ID | Test type | Tooling | Status | Section |
|---|---|---|---|---|
| D1 | Unit tests tied to user stories | Jest | In progress | [§4](#4-unit-tests-tied-to-user-stories-d1) |
| D2 | Code coverage | Jest `--coverage`, CI artifact | In progress | [§5](#5-code-coverage-d2) |
| D3 | Performance tests | k6 against staging | Step 5 | [§6](#6-performance-tests-d3) |
| D4 | Security and database tests | Jest, Semgrep, gitleaks | In progress | [§7](#7-security-and-database-tests-d4) |
| D5 | Static analysis | Semgrep (CI); SonarQube/SonarCloud (pending) | In progress | [§8](#8-static-analysis-d5) |
| D6 | Penetration tests | OWASP ZAP against staging | Step 5 | [§6](#6-performance-tests-d3) |
| D8 | TDD evidence | expected-failures history | Done | [§2](#2-test-strategy-and-tdd-evidence-d8) |

## 4. Unit tests tied to user stories (D1)

Every acceptance test file is named after the user story it checks (`US-<area>-<n>`),
and each scenario inside it is labelled with its Given/When/Then number, so a test maps
directly to a requirement (F3, artifact traceability). The per-module cases are gathered
from each module owner and summarised in [§9](#9-results-by-module).

Two levels of test meet this requirement. The **acceptance / integration** tests drive a
story end to end through the HTTP API (most `US-*` files). The **unit** tests exercise a
single function in isolation, with no database or network: the AI triage tests
(`US-AI-01`, `US-AI-03`, `US-AI-04` scenarios 4.1–4.2, `US-AI-05`) call the pure functions
in `src/triage.js` directly and are named after their stories (see [§9.5](#95-ai-triage)).

_Each module owner provides the list of cases their module must pass, with the US-* story
of each — including any further unit tests for logic worth testing in isolation. Those are
collected here and in §9 as the owners fill their sections._

## 5. Code coverage (D2)

A separate CI `coverage` job runs the acceptance suite under **c8**
(`pnpm exec c8 pnpm test`). It is kept apart from the gated `test` job on purpose:
coverage instrumentation slows execution and can perturb timing-sensitive tests, so it
must not decide the pass/fail gate; the coverage job never fails the build.

c8 records `NODE_V8_COVERAGE` for the **whole Node process**, so it captures the NestJS
application the tests load as separately compiled JavaScript from `apps/api/dist` (through
`src/app.js`) — which Jest's own V8 provider did not attribute. Because the API is built
with source maps (`apps/api/tsconfig.json`, `sourceMap: true`), c8 maps the figures back
to the TypeScript source in `apps/api/src`, not to the compiled `dist`. The include/exclude
globs are in `.c8rc.json` (`apps/api/dist/**/*.js` and the `src/` bridges, with `all: true`
so unexercised files count as 0%).

- A `text-summary` prints in the CI log of the `coverage` job.
- The full report (`lcov`, HTML, `json-summary`) is written to `coverage/` and kept
  as the **`coverage-report`** artifact on every run (`.github/workflows/ci.yml`,
  `Upload coverage report (D2)`). Download it from the run’s Artifacts section and
  open `coverage/index.html`.

Because the suite is driven through the HTTP API, this is effectively **integration
coverage** of the backend. A first attempt used Jest's built-in V8 coverage, but it only
instrumented the `src/` bridges (≈ 119 lines), not the dynamically required `apps/api`
build — hence c8.

Representative figures (CI run on `feat/ci-coverage`, 2026-11-22):

| Metric | Coverage |
|---|---|
| Statements | 91.36% (4369 / 4782) |
| Branches | 76.55% (467 / 610) |
| Functions | 84.41% (195 / 231) |
| Lines | 91.36% (4369 / 4782) |

The per-module breakdown is in the HTML report (`coverage/index.html` in the artifact).

> **New dependency:** this adds `c8@10.1.3` (dev-only, exact version), listed here for
> Güney's approval (§6). If it is not approved, the fallback is the bridge-level Jest V8
> report or self-hosting coverage another way.

## 6. Performance tests (D3) and penetration tests (D6)

_To be written by Abed in step 5, after staging is live._ Performance: k6 scripts in
[`tests/load/`](../../tests/load) run against the staging URL, checking the latency
limits from the design decisions (D-RT-1, D-DASH-4, US-AI-04). Penetration: an OWASP ZAP
scan against staging, with the findings recorded here.

## 7. Security and database tests (D4)

The security and database tests live in [`tests/nonfunctional/`](../../tests/nonfunctional):
`security.test.js` and the database/constraint tests added in PR #22. They check, at both
the database layer (Prisma constraints) and the API layer (status code and row count),
that unique constraints hold, request creation is idempotent, passwords are stored as
Argon2id hashes, and no password, hash or server secret appears in any response. Static
secret scanning (gitleaks) and SAST (Semgrep) run on every pull request.

_The database-specific results are written by Zeynep in [§9.2](#92-database); the auth
and secret results by Abed._

## 8. Static analysis (D5)

Two static-analysis tools already run on **every pull request** in CI and must be green
to merge (`.github/workflows/ci.yml`): **Semgrep** (SAST, source scanning for insecure
patterns) and **gitleaks** (secret scanning over the whole history). Together they cover
the "analysis on the code" requirement today.

### SonarQube / SonarCloud feasibility on this private repository

The question for D5 was whether SonarQube/SonarCloud can be used on QRest, which is a
**private** GitHub repository.

- **SonarQube Cloud (SonarCloud) Free plan _does_ cover private projects**, up to
  **50,000 lines of code per organization**, with main-branch analysis and pull-request
  analysis when the PR targets the main branch, up to **5 organization members**, and a
  GitHub binding (DevOps platform integration). (SonarSource, _subscription plans_,
  checked 2026-11-22.)
- **QRest fits the size limit.** The repository is about **15,500 lines** of source
  (`apps/api/src` ≈ 4.7k, `apps/web/src` ≈ 6.3k, `tests` ≈ 4.2k, `packages/shared` and
  `src` the rest) — well under the 50k cap.
- **The 5-member cap is not a blocker.** The Free plan allows **5 organization members**
  and the team has **6**, but only the two D5 owners (**Güney and Abed**) need to be
  SonarCloud members to run and read the analysis; the rest of the team sees the results
  through the PR decoration on GitHub, so the cap is not reached. Branch analysis on the
  Free plan is limited to the main branch plus PRs that target it — which matches our
  workflow (all PRs target `main`).
- **Self-hosting is the fallback.** SonarQube **Community Edition** is free and can run
  as a container in CI if the cloud plan is unsuitable, at the cost of more setup and a
  longer pipeline.

**Recommendation.** SonarCloud's Free plan is feasible for QRest and needs no self-host:
bind the repo through the SonarCloud GitHub app and add a SonarCloud analysis step to CI,
with the project token kept as a GitHub secret (never committed, §6). Use **CI-based
analysis** (not SonarCloud's Automatic Analysis) so the step can import the `lcov`
coverage report produced by the coverage job (#31); that puts the coverage figures of §5
into SonarCloud as well. If the token or the third-party review of the code is a problem,
keep **Semgrep + gitleaks** as the documented SAST/secret replacement (they already
satisfy D4/D5 in CI) or run SonarQube Community Edition in CI. Sending the code to
SonarSource is a third-party decision, so **Güney decides** (D5 owner with Abed) and, if
yes, provides the SonarCloud organization and token; the CI step and a results summary are
then added here.

**Decision (Güney, 2026-11-22): SonarQube Community Edition in CI, not SonarCloud.** The
code does not leave the CI runner and no token or account is needed. The `coverage` job
starts a throwaway SonarQube server (`sonarqube:26.10.0.133078-community`) as a service
container, runs the scanner (`sonarsource/sonar-scanner-cli:12.3.1.4302_8.3.1`) with
`sonar-project.properties` and the c8 `lcov` report of §5, and keeps the quality gate,
measures, issues and security hotspots as the **`sonarqube-report`** artifact (summary in
the job's run summary). The result is recorded, not enforced: the job does not fail on
the quality gate. Community Edition analyses one branch and does not comment on pull
requests, so the figures are read from the artifact of the run on `main`. Coverage
counts the API and the `src/` bridges; `apps/web/src` is excluded from the coverage figure
because the web app has no unit-test runner. _Results summary: Abed, after the first run
on `main`._

## 9. Results by module

Each module owner writes the results for their module: what their tests check, the
US-* stories covered, and the outcome. Fill your subsection in your own pull request.

### 9.1 API

The API (`apps/api`, WBS 5.3 and 5.4) is tested through HTTP. Each acceptance test calls
`createApp()` from `src/app.js`, which returns the real NestJS application, and sends
requests to it with supertest. A local PostgreSQL database is emptied and seeded again
before every test (`tests/support/setup-db.js`). So every API test is an **integration
test of one user-story scenario**: routing, guards, validation, the services and the
database together. The rules that live in plain functions (status transitions, form
validation, QR tokens, the SLA rule, the dashboard filter, token claims, passwords,
settings) are listed as **unit cases** with their stories in issue #26, so that they
can also be tested without a database (§4, D1).

**Results.** Measured on 2026-11-23 on `main` (`dff21a0`) with PR #30, against a local
PostgreSQL database with the test-only secrets of CI:

| Area | Stories | Pass | Fail | Todo | What the tests check |
|---|---|---|---|---|---|
| Log in and roles | US-AUTH-01 to 05 | 11 | 0 | 1 | Tokens and role in the access token; one 401 for a wrong password and an unknown username; refresh, and a refresh token refused after log out; 401 without a token or with an edited one, 403 for the wrong role; no password or hash in any answer that contains a user |
| Guest access by QR | US-QR-01 to 04 | 12 | 0 | 0 | A valid token resolves to its room; a changed, forged or malformed token, or a removed room, gives 401; the room comes only from the token (D-QR-2); the 24-hour rule (D-QR-3); only an admin makes a token; the signing key never appears in an answer |
| Request lifecycle | US-LC-01 to 11 | 47 | 0 | 0 | Every row of the transition table (409 for a forbidden change); the department and owner checks (403); release, reassign, cancel by guest and by manager, rating window; one history record per change; SLA breach |
| Guest form | US-FORM-01 to 04 | 12 | 0 | 2 | Only active categories, chosen by id; description kept exactly as written, 1 to 500 characters; photo type and size, and the form kept after an error; one request for a repeated submission (201, then 200) |
| Administration | US-ADMIN-01 to 05 | 21 | 0 | 2 | Rooms, staff accounts and categories: deactivated, never deleted (D-ADMIN-1); 409 for a used name, for open requests and for the last admin; QR code as PNG and as PDF; the production link address (D-ADMIN-4); admin only |
| Dashboard | US-DASH-01 to 07 | 16 | 0 | 0 | Averages computed from the history; hours in the hotel's time zone; "no data" instead of 0; staff results; SLA breach rate; filters by date, category and staff, combined with AND; managers only |
| Real-time | US-RT-01 to 06 | 1 | 0 | 11 | See "Open points" below |
| Security, reliability | `nonfunctional/security`, `reliability` | 11 | 0 | 0 | The same 401 for an unknown username; a JWT edited to admin and a missing token give 401; the QR key and password hashes never appear in an answer; the room comes from the token; SQL- and script-like text is stored as text; a tampered QR token creates nothing; one owner for two claims at the same moment (one 200, one 409); one request for a double submission; a create within 5 s even when the AI path runs |
| Deployment | US-CICD-01 to 05 | 8 | 3 | 6 | The 3 failures are the deploy jobs (US-CICD-02), which come with the staging deployment (Güney); until #39 (staging deployment) is merged, they are the only entries left on `ci/expected-failures.json`; with #39 they pass and the list is empty |

The triage call on request creation (US-AI-02) is reported in §9.5. The database
constraints are reported in §9.2.

**What the tests found in the API.** The acceptance tests were written before the code
(§2), so most of them were red until a feature was built. After the backend was
considered done, 11 API tests were still red. Güney checked each one against the design:

- **One was an API bug: US-AI-02 2.2** (PR #30). Request creation never called the triage
  service, so every request was stored without a suggestion. The backend task list had
  this step (B13), and `create-request.puml` draws it, but the code had left it out.
- **Ten were the tests' fault**: old field names or a wrong expectation. Nine were
  corrected in PR #29 and US-AI-02 2.3 in PR #34; the cause of each is recorded there.

One green test was too weak. **US-LC-01 1.2** passed even before PR #30, because it
checked only that the suggestion fields exist, not their values. The case that closes
this gap is in #26 (11.2).

**Coverage of the API code.** c8 over the same run (method in §5), lines and branches
per module of `apps/api/src`:

| Module | Lines | Branches | Note |
|---|---|---|---|
| `qr-access`, `prisma` | 100% | 89% / – | |
| `auth` | 99.5% | 87.5% | |
| `dashboard` | 98.9% | 85.0% | |
| `requests` | 96.5% | 80.4% | |
| `health` | 96.4% | 66.7% | |
| `admin` | 90.7% | 66.1% | `categories.service.ts` 79%: some error branches of the category update |
| `common` | 87.5% | 50.0% | `not-implemented.ts` 0%: every route is built, so nothing calls it any more |
| `realtime` | 84.9% | 81.3% | `realtime.gateway.ts` 69%: no automated test opens a socket (see below) |
| `storage` | 73.6% | 62.5% | The S3 storage service (`s3-storage.service.ts`, Tigris in the deployment; measured before #51 renamed it from `r2-storage.service.ts`) 45%: the tests store photos on the local disk; the bucket is used only in the deployment |
| All of `apps/api` and `src/` | 92.0% | 77.1% | |

**Open points.**

- **Real-time delivery is not tested automatically.** Of the US-RT scenarios, only US-RT-05
  5.2 is an automated test. The others are `test.todo`, because they need a Socket.IO or
  EventSource client in the tests, and adding one is a new package that needs Güney's
  approval. They were checked with a script against a running API when real-time was
  built (PR #13): the handshake refused with no token, a garbage token, a refresh token
  and an expired token; own department only, managers see all; a colleague's claim and
  the guest's status within 2 s; both departments after a category change; one SLA alert
  per request within 60 s. This is the main gap of the API tests. Abed's Playwright run
  on staging (step 5) is planned to cover it end to end.
- **An access token outlives a deactivation by up to 15 minutes.** `JwtAuthGuard` checks
  only the signature and the expiry, and the socket follows the same rule. The refresh
  tokens are revoked at once, so a deactivated account loses access when its access
  token expires. Closing the 15 minutes needs a database read on every request; it is a
  trade-off of the token lifetimes (D-AUTH-1, backend-auth.md), not a test failure.
- **CORS** (an open point of PR #13) is closed. PR #23 allows the web app's origin. It was
  checked with curl and a Socket.IO client against a running API; no Jest test covers it,
  because the tests do not run in a browser.
- **Other `test.todo` scenarios of the API stories** need a decoder or the browser:
  US-ADMIN-04 4.1b and 4.2b (decode the PNG, parse the PDF), US-FORM-03 3.4 (the photo
  URL without a login), US-AUTH-05 5.1 (the stored hash, which Zeynep's database tests in
  PR #22 check at the database level), and US-FORM-04 4.3 (a frontend test).
- **Performance** of the API (D-RT-1, D-DASH-4, US-AI-04) is measured with k6 against
  staging in step 5 (§6).

### 9.2 Database

_Results of the constraint, idempotency and secret tests (PR #22) and of the consistency
test: to be written by Zeynep in her next pull request._

#### Seed passwords and modes (B5, B6, D6)

Staging is on the internet, and the seed used to write fixed passwords (`pw-admin`, `pw-mgr`,
...) that anyone who reads the repository knows. Decision of Güney, 2026-11-23 (CLAUDE.md
section 1): the fixed passwords stay only for local and CI runs. The seed
([`apps/api/prisma/seed.ts`](../../apps/api/prisma/seed.ts)) now takes every value from the
environment, so the same command (`pnpm --filter @qrest/api db:seed`) runs unchanged on a
laptop, in CI, on staging and on production. The names are listed, empty, in
[`apps/api/.env.example`](../../apps/api/.env.example); the values live only in the hosting
secrets.

| Environment | Settings | What the seed writes |
|---|---|---|
| Laptop, CI | none | departments, 3 categories, rooms 101 and 102, the 5 demo accounts with the fixed passwords; the tests and CI are unchanged |
| Staging | `SEED_PASSWORD` | the same demo data; every demo account uses `SEED_PASSWORD` and the fixed passwords no longer log in |
| Production | `SEED_MODE=production`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | no demo data: the 3 departments (no route creates them) and one admin; rooms, categories and staff are created by that admin. A second run leaves an existing admin, and its password, unchanged |

Safeguards: all settings are checked before the first write, so a refused run writes
nothing; the fixed passwords are refused on a database that is not local, so a staging run
with `SEED_PASSWORD` forgotten stops instead of publishing them; `SEED_PASSWORD` and
`ADMIN_PASSWORD` need at least 12 characters; no password is ever printed.

[`tests/nonfunctional/seed.test.js`](../../tests/nonfunctional/seed.test.js) runs the seed as a
separate process, as `pnpm db:seed` does, for each row of the table and for each refusal,
and logs in through the API to check which passwords work (7 tests).

#### Dashboard at scale (D3, B3; D-DASH-4)

D-DASH-4: the dashboard answers within 2 seconds for a period that holds up to 10,000
requests. The seed option `SEED_REQUESTS=<n>`
([`apps/api/prisma/seed-requests.ts`](../../apps/api/prisma/seed-requests.ts), demo mode
only) writes _n_ finished requests in 2026-07-01 to 2026-09-30, the period of
[`tests/load/dashboard.k6.js`](../../tests/load/dashboard.k6.js): 60 % rated, 30 % done,
10 % cancelled, each with its full `RequestHistory` chain (about 4.4 records per request),
a rating for every rated request and some SLA misses. The data is reproducible (fixed
pseudo-random sequence) and a second run adds nothing.

[`tests/nonfunctional/dashboard-scale.test.js`](../../tests/nonfunctional/dashboard-scale.test.js)
seeds 10,000 requests, checks the counts and that every timestamp column equals its history
record (0 mismatches), and times the two dashboard routes through the API: one warm-up call,
then 5 runs each. Results of the CI run on PR #46 (GitHub-hosted runner, PostgreSQL 16 service
container, warm, no network between API and database):

| Route, period 2026-07-01 to 2026-09-30 | Median | Slowest | Limit |
|---|---|---|---|
| `GET /dashboard/metrics` (10,000 requests, 43,952 history records) | 140 ms | 153 ms | 2,000 ms |
| `GET /dashboard/staff` | 60 ms | 137 ms | 2,000 ms |

Both are far below the limit. The query plan of the history lookup (the `RequestHistory`
part of `DashboardService.metrics`, `EXPLAIN ANALYZE` printed in the CI log) shows:

- **Whole period:** 23 ms. PostgreSQL reads `Request` and `RequestHistory` with sequential
  scans and joins them with a hash join. All 10,000 requests match, so this is the cheapest plan.
- **One day** (about 100 requests): `Request` is found through its `createdAt` index, but
  `RequestHistory` is still read in full (2.9 ms). At 44,000 rows (559 pages) a sequential
  scan is cheaper than probing the index `RequestHistory(requestId, newStatus, createdAt)`.

So at this size the latency limit holds **without** the history index: the table is small
enough to read in a few milliseconds. The index is for the case it was designed for, a much
larger history (years of data) with short periods. No schema change follows from the
measurement (B3). These numbers are from CI, not from the hosted database. Abed's k6 run on
staging (§6) uses the same data through `SEED_REQUESTS=10000` and measures over the network,
on a warm instance.

### 9.3 Guest app

The guest app is the browser interface opened from a room QR link. Its acceptance
criteria are the guest-facing scenarios in `US-QR-01/02`, `US-FORM-01/02/03/04`,
`US-LC-01/06/08`, `US-RT-04/05`, `US-I18N-*` and `US-A11Y-*`. The executable
acceptance files are in [`tests/functional/`](../../tests/functional) and
[`tests/frontend/`](../../tests/frontend); they are maintained by Abed.

| Check | Evidence | Result in this worktree |
|---|---|---|
| Guest frontend compiles against the shared API types | `tsc -p tsconfig.json --noEmit` and `vite build` in `apps/web` | Pass (local build, 2026-11-25) |
| API contract alignment | `apps/api/src/qr-access/`, `apps/api/src/requests/`, `apps/api/src/realtime/` compared with `apps/web/src/guest/api.ts` | Source review: routes, payloads and response wrappers align; not an end-to-end run |
| QR resolution, invalid token, request create (201/retry 200), list/read, photo, cancel, rate and SSE | `US-QR-01/02`, `US-FORM-01/02/03/04`, `US-LC-06/08`, `US-RT-04/05` | Pass against the real API (2026-11-25), see the run below |
| Stream closed by an HTTP error (US-RT-05 5.2) | Stub API (`/stream` 401 or 500) and the real API (step 10 below) | Pass (2026-11-25): 401 shows the invalid-room screen, real API included; 500 shows "Live updates stopped" with a retry button (stub only) |
| "Assigned" step on the status screen | `guestRequestJson` in `apps/api/src/requests/request-json.ts` | The guest view has no assignment time, so the step shows no time, in the mocks too |
| Turkish/English and accessibility acceptance | `tests/frontend/US-I18N-*.test.js`, `US-A11Y-*.test.js` | Existing acceptance files identified; not run here |

The guest API client uses `VITE_USE_MOCKS` to select mocks and `VITE_API_URL` for
the API origin. The live path uses the API's JSON/multipart routes and the native
`EventSource` guest stream. The guest screen applies `request.updated` events to
the request whose id matches the event. Photo links are resolved against the API
origin and continue through the API's room-authorized photo route; bucket URLs are
not exposed to the browser.

#### Run against the real API (2026-11-25, B1)

Setup: branch `feat/guest-real-api` at `19c6c50`, local API (`pnpm --filter @qrest/api
start`) on PostgreSQL 16 with the demo seed, web app with `VITE_API_URL=http://localhost:3000`
at `http://localhost:5173`, Chrome. Room links from `POST /admin/rooms/:number/qr`.
The guest steps were done in the guest interface. The staff steps (claim, start,
complete as `hkA`), room deactivation (`admin1`), the repeated create and the photo
upload were sent to the API directly from the browser, not through the staff screens.
The run was done by an AI agent (Claude Code) and watched by Azra and Nehir.

| # | Step | Result |
|---|---|---|
| 1 | Open the room 101 link | Pass: no login, "Room 101" |
| 2 | Create a request (Housekeeping, "Could I get two extra towels?") | Pass: `POST /g/:qrToken/requests` 201, status screen, stream 200, "Live" |
| 3 | Same body and `clientRequestId` twice | Pass: 201, then 200 with the same `id`; no second request in the list |
| 4 | List and detail | Pass: both requests listed and open correctly |
| 5 | Photo (multipart PNG) | Pass: 201, `GET` of `photoUrl` 200 `image/png`, thumbnail on the status screen |
| 6 | Claim, start, complete as `hkA` | Pass: Assigned, In progress and Done arrive without a reload; Assigned shows no time; the cancel button goes away after start |
| 7 | Rate 5 with a comment | Pass: `POST .../rate` 200, thank-you screen |
| 8 | Cancel a CREATED request | Pass: in-page confirmation, `POST .../cancel` 200, "Your request was cancelled" |
| 9 | Changed token | Pass: `resolve` 401, invalid-room screen |
| 10 | Room 102 deactivated while its status screen is open, then the API process is stopped and started | Pass: "Connection lost · reconnecting…" while the API is down; on restart `stream` 401, `resolve` 401, invalid-room screen |

Not covered: a photo over 5 MB (413), the TR/EN switch in the guest interface (both
category lists were read from the API), the staff screens themselves.

Seen during the run, outside the guest app:
- The English category names are the seed keys (`housekeeping`, `roomService`,
  `technical`), because the seed sets `nameEN` to them; the guest screen shows them as
  they are. Raised with Güney and Zeynep.
- Without a Groq key the water-leak request got NORMAL priority from the keyword rules.
- Deactivating a room does not end the room's open guest stream; it ends only when the
  connection drops. Ctrl+C on the API stops listening but keeps open SSE connections, so
  step 10 needed `pkill -9 -f dist/main.js` to drop them.

The web package has no unit-test runner, so no new frontend test framework was added.
The staging walkthrough is documented in
[`docs/presentation/guest-walkthrough.md`](../presentation/guest-walkthrough.md)
and still needs rehearsal on staging.

### 9.4 Staff and admin screens

The staff, manager and admin screens (WBS 5.6, `apps/web/src/staff/`) are the React
client of the staff side of the API: the request queue of a department (STAFF), the live
queue of every department and the dashboard (MANAGER, ADMIN), and rooms, staff accounts,
categories and QR codes (ADMIN). They hold no business rule of their own: every status
change, role check and validation is done by the API, which answers 401, 403, 409 or 400
with a code from `ApiErrorCode` / `FieldErrorCode`; the screens show what the role may do
and turn the code into a TR or EN sentence.

**How the module is checked.**

| Check | What it covers | Stories | Result |
|---|---|---|---|
| Acceptance tests of the API the screens call (`tests/functional/`) | Log in and roles, lifecycle, real-time events, dashboard numbers, administration | US-AUTH-01 to 05, US-LC-02 to 05, US-LC-07, US-LC-11, US-RT-01 to 03, US-RT-05, US-RT-06, US-DASH-01 to 07, US-ADMIN-01 to 05 | See [§9.1](#91-api): they test the API, not the screens |
| `US-I18N-02` scenario 2.1 | TR and EN message files have the same keys and no empty value; this includes every `staff.*` key and the sentence of each error code | US-I18N-02 | Passes |
| Contract check against the API code | Each answer the screens read (`staffRequestJson`, `admin-json.ts`, the dashboard services, `AuthService.login`) compared field by field with `staff/api.ts`, done when the screens moved from the mocks to the real API | B1 | 8 defects found and fixed, listed below |
| Type check and production build | `tsc --noEmit` and `vite build` of `apps/web`; the production build contains no mock code (CLAUDE.md section 5) | — | Pass |
| Manual run against the mock (`VITE_USE_MOCKS=true`) in a browser | Log in as STAFF, MANAGER and ADMIN, reload keeps the session, queue, dashboard filter by staff member and category, QR PDF, deactivation blocked by open requests, an existing room number | US-AUTH-01, US-AUTH-02, US-DASH-06, US-ADMIN-01, US-ADMIN-02, US-ADMIN-04 | Pass |
| Manual run against the real API (local) | The same flows, plus claim, start, complete, reassign and cancel, and a live update in a second tab | B1, US-LC-02 to 05, US-LC-07, US-RT-01, US-RT-02 | Pass (2026-11-23, author's Mac, PR #41 with its review fixes): all three checklists of #41, including the two 409 HAS_OPEN_REQUESTS cases; details in #41 |
| End-to-end and accessibility on staging (Playwright; axe-core if approved, CLAUDE.md section 6) | The use cases of the screens, keyboard use, contrast, text instead of colour alone | US-A11Y-01 to 05, US-I18N-01, US-I18N-02 2.3 | Step 5 ([§6](#6-performance-tests-d3-and-penetration-tests-d6)) |

The screens' own test cases, one line each with its US-* story and expected result, are
listed for Abed in issue #42 (D1). The web app has no
unit-test runner; adding one needs Güney's approval (CLAUDE.md section 6), so these
cases are checked by the acceptance tests and by the Playwright run on staging.

**Defects found when the screens moved to the real API.** The screens were first built
against a mock (PR #11), before the backend existed (PR #13). Comparing the two found the first seven; the review of #41 found the eighth:

| # | Defect | Effect before the fix | Fix |
|---|---|---|---|
| 1 | The QR PDF body was `{ rooms }`; the API reads `{ roomNumbers }` | Every PDF request answered 400 | Body `{ roomNumbers }`, strings (US-ADMIN-04) |
| 2 | The dashboard filter sent `?category=&staff=` with a username | The API ignored the filter, so the numbers were never narrowed | `?categoryId=&staffId=`, ids (US-DASH-06) |
| 3 | The error codes were guessed (`ROOM_EXISTS`, `DEPARTMENT_REQUIRED`, `OPEN_REQUESTS`, ...) | Most API errors fell back to a generic sentence by HTTP status; a field the API refused (an unknown department, an invalid target time) was not marked at the field | `ApiErrorCode` / `FieldErrorCode` from `@qrest/shared`; the forms read `errors.<field>` of `VALIDATION_FAILED` (D-I18N-3) |
| 4 | The log-in answer has only the two tokens and the claims have no username | The header showed the user's id instead of the name | The name typed in the form is kept with the session (US-AUTH-01) |
| 5 | The department was shown by id | The header and the staff queue showed a UUID | The name comes from `GET /departments` |
| 6 | The suggested staff member is `suggestion.staff`; the screens read `suggestion.assignee` | The suggested assignee never appeared (US-AI-02, US-AI-03) | The API's field is read |
| 7 | A deactivation blocked by open requests lists `{ id, status, room }`; the screen read `roomNumber` | The admin saw request ids instead of room numbers (D-ADMIN-2) | The API's field is read |
| 8 | A category's department change refused with `409 HAS_OPEN_REQUESTS` was not handled on the category page (found in the review of #41) | The admin saw the sentence written for accounts, with no rooms | Its own sentence with the rooms from `openRequests` (US-ADMIN-03, D-ADMIN-2) |

None of these was an API defect: in each case the API matched `components.md` and the
screens did not. The mock was changed to answer exactly like the API, so the screens run
the same code with and without it.

**Static analysis.** SonarQube (PR #36) reported `Math.random` in the staff mock: a mock
refresh token and the simulated network delay. The token now uses `crypto.randomUUID()`
and the delay is fixed, so the module has no open finding of this kind. The mock is never
part of a production build.

**Known limits.**
- The backend stores the AI suggestion on a new request since Nisanur's PR #30 (merged
  2026-11-23). The real-API run above was done before that merge, so the suggestion flows
  (US-AI-02, US-AI-03) were seen on the mock only. Their check against the real API is
  planned in Abed's Playwright run on staging (step 5; case 4.6 of #42).
- The sound and vibration alert for a new request is only an extra to the visible notice
  (US-A11Y-03); browsers may block sound before the first tap, which is expected.

_Issue #15: D7 (this section), B1, E2. Written with the help of an AI coding agent
(Claude Code), which compared the screens with the API code and drafted the text; the
author checked every row against the code and the runs (E2, E4)._

### 9.5 AI triage

The AI triage module (WBS 5.7) suggests a category, a priority and a least-busy assignee
for a new request; it **never assigns the request itself** (D-3). It is covered by the
`US-AI-*` tests, which are both the module's **unit tests** (they call the pure functions
in `src/triage.js` directly, with no database or network) and its **integration tests**
(through the API).

| Story | Scenario(s) | What it checks | Kind |
|---|---|---|---|
| US-AI-01 | 1.1–1.4 | `suggest` returns a category + priority; `parseModelAnswer` rejects bad JSON / an unknown category | unit |
| US-AI-01 | 1.5 | the keyword safety net raises a model `NORMAL` to `HIGH` when a HIGH keyword is present (D-AI-4) | unit |
| US-AI-03 | 3.1–3.3 | `suggestAssignee` picks the least-busy active staff in the right department, else null | unit |
| US-AI-04 | 4.1–4.2 | `classifyByRules` keyword fallback: a match → `RULES`, no match → `NONE` | unit |
| US-AI-04 | 4.3 | the guest confirmation returns within 5 s even when the AI path runs (D-AI-3) | integration |
| US-AI-05 | 5.1 | only the description + category names reach the model — never the room, photo or guest id | unit |
| US-AI-06 | 6.1 | `/triage/eval` reports category accuracy and HIGH-recall per language over ≥100 samples | integration |
| US-AI-02 | 2.1–2.4 | the suggestion is applied without taking control (priority order, guest category kept, re-categorise, lower priority) | integration |

All of these pass except US-AI-02 **2.2**, which depends on the backend storing the
suggestion on a new request (Nisanur's PR #30). US-AI-02 **2.3** was a test bug, not a
backend gap — it matched a history record by a `type` field that does not exist — and is
corrected in a separate test PR. Every other test was removed from
`ci/expected-failures.json` as it turned green (PRs #10, #29).

**Fallback and timing.** The module calls the LLM with a **3-second limit** (D-AI-3); on
any timeout or error it falls back to the keyword rules, so the guest never waits.

**Evaluation.** `/triage/eval` scores a labelled set of 108 samples (half Turkish, half
English, `triage.eval-data.ts`) and reports category accuracy and HIGH-recall per
language. Note that the evaluator scores the **keyword rules** (`classifyByRules`) only,
not the live model, so its numbers are the rules' floor rather than the model's
performance; a model-in-the-loop evaluation over a real, independently-labelled corpus
(US-AI-06 scenario 6.2: category ≥ 85%, HIGH-recall ≥ 90%, D-AI-4) is still needed and
remains a `test.todo`.

**Provider.** The LLM provider is configured through environment variables
(`GROQ_API_KEY` / `GROQ_MODEL`), with the keyword rules kept as the safety net (HIGH if
the model **or** a rule says HIGH). The provider is **Groq**, model `openai/gpt-oss-20b`
(team decision 2026-11-22; reason and privacy trade-off in Design Report §6.1). Without a
key the module uses the rules alone, so the tests need no key.

---

_Issue #15: D7 (this report), D8 (§2, TDD evidence). Generated with the help of an AI
coding agent (Claude Code); the author reviewed and edited the content (E2, E4)._
