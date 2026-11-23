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

_To be written by Zeynep (after this skeleton is merged)._

### 9.3 Guest app

_To be written by Nehir._

### 9.4 Staff and admin screens

_To be written by Azra._

### 9.5 AI triage

The AI triage module (WBS 5.7) suggests a category, a priority and a least-busy assignee
for a new request; it **never assigns the request itself** (D-3). It is covered by the
`US-AI-*` tests, which are both the module's **unit tests** (they call the pure functions
in `src/triage.js` directly, with no database or network) and its **integration tests**
(through the API).

| Story | Scenario(s) | What it checks | Kind |
|---|---|---|---|
| US-AI-01 | 1.1–1.4 | `suggest` returns a category + priority; `parseModelAnswer` rejects bad JSON / an unknown category | unit |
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
language. The quality thresholds (US-AI-06 scenario 6.2: category ≥ 85%, HIGH-recall
≥ 90%, D-AI-4) need a real, independently-labelled corpus and remain a `test.todo`.

**Provider.** The LLM provider is configured through environment variables, with the
keyword rules kept as the safety net. The specific provider and model are set by the team
decision and are documented, together with the Design Report (§6.1), in the provider pull
request; this section is updated there.

---

_Issue #15: D7 (this report), D8 (§2, TDD evidence). Generated with the help of an AI
coding agent (Claude Code); the author reviewed and edited the content (E2, E4)._
