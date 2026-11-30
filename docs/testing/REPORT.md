# Software Testing Report

| | |
|---|---|
| Course | CMPE 331 Software Engineering Concepts, Fall 2026-2027 |
| Project | QRest |
| Team | Güney Tepeli, Nisanur Kaptan, Nehir Artut, Azra Bilgili, Zeynep Nil Aksoylu, Abed Bikbachi |
| Repository | https://github.com/Guney-Tepeli/QRest |
| Branch | `main` |
| Date | 29.11.2026 |

This report gathers the software testing artifacts of QRest (Issue #15, items D1–D8).
It does not repeat the tests; each section summarises one kind of testing and links
to the files in the repository. It is the shared deliverable for D7: the sections
in [§9 Results by module](#9-results-by-module) are written by each module's owner.

> **Status (29.11.2026): approved.** Reviewed in PR #62 (approved on 29.11.2026) and merged into
> `main`; the figures were brought up to date afterwards (#44, #84, #85 and the last update of
> the coverage figures and this header). The test artifacts the course asks for are in
> [`docs/tests/`](../tests): the traceability matrix with requirements and code coverage
> ([`coverage/`](../tests/coverage)), the non-functional tests and their results
> ([`non-func-tests/`](../tests/non-func-tests)), and the SonarQube results with the mitigation of
> each issue ([`quality/`](../tests/quality)). The most important tests and how to read their
> results are in [§10](#10-important-tests-and-how-to-read-the-results).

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
| Traceability matrix, requirements and code coverage | [`docs/tests/coverage/`](../tests/coverage) (built by [`ci/traceability-matrix.js`](../../ci/traceability-matrix.js)) | Abed, Güney |
| Non-functional tests and results | [`docs/tests/non-func-tests/`](../tests/non-func-tests) | Abed, Zeynep |
| SonarQube results and mitigation | [`docs/tests/quality/`](../tests/quality) | Abed, Güney; fixes by module owners |
| This report | `docs/testing/REPORT.md` | Abed; each owner for §9 |

### Summary in numbers

| | |
|---|---|
| User-story test files (one per story) | 62 (53 backend in `tests/functional/`, 9 frontend in `tests/frontend/`) |
| Tests in the suite (29.11.2026, `main` at `a948482`, after #64, #66 and #75) | 253: **211 passed, 0 failed**, 42 `test.todo` (25.11.2026, `eea2190`: 230, 188 passed; the 23 new tests are the 19 unit tests of #66, 2 seed tests of #64 and 2 keyword-fallback tests of #75). The 42 `test.todo` entries leave 37 scenarios uncovered. The other 5 belong to scenarios covered elsewhere: US-ADMIN-04 4.1b and 4.2b (extra checks of passing scenarios: they decode the PNG and parse the PDF), US-AUTH-05 5.1 (the database test of the hash), US-I18N-02 2.2 (the seed test, #64) and US-I18N-03 3.1 (a unit test, #66) |
| Acceptance scenarios covered by a passing test | 117 of 154 (76.0%); 0 failing, 0 without a test; 28 automated tests are unit tests, 178 integration, 5 both ([matrix](../tests/coverage/traceability-matrix.md)) |
| Code coverage of the API (c8) | 91.8% lines, 77.6% branches, 85.5% functions (CI on `main` at `f7fcae0`, 2026-11-29) |
| Non-functional test files | 6 Jest files, 41 tests, all passing (13 `database`, 7 `consistency`, 9 `seed`, 1 `dashboard-scale`, 3 `reliability`, 8 `security`; CI on `main` at `05d9454`, 2026-11-29) |
| Load scripts (k6) and penetration scan (ZAP) | 4 k6 commands with 3 scripts in 6 runs (request creation: burst and two model probes; dashboard with 1 and 10 users; real-time with [`tests/load/realtime-socketio.k6.js`](../../tests/load/realtime-socketio.k6.js)); results in the non-functional folder. 2 ZAP baseline runs (before and after the header fixes, `1e4953d`). All against staging |
| SonarQube | Quality gate passed; 7 open issues on `main` at `05d9454` (2026-11-29), none of high severity (10 on 2026-11-24) |
| Tests still failing by design (`ci/expected-failures.json`) | **0**, down from 150 at the start of the code phase |

## 2. Test strategy and TDD evidence (D8)

QRest was built test-first. The full acceptance suite — one test file per user story,
written as Given/When/Then scenarios — was committed **before** the implementation, in
**PR #2 (merged 2026-10-08)**, where every test failed "by design" against empty stubs. The
`ci/expected-failures.json` list did not exist yet in PR #2; it was created with all 150
failing tests in `38b2826` (2026-11-16, merged in PR #16), on the skeleton, before any
feature code.

The `ci/expected-failures.json` list is the mechanism that keeps this honest: CI fails
if a test that is **not** on the list fails, **and** if a test **on** the list now
passes. So as each feature lands, its tests must be removed from the list in the same
pull request (`node ci/check-expected-failures.js jest-results.json --write`). The list
is therefore a running record of TDD progress.

| Milestone | Tests still failing by design | Evidence |
|---|---|---|
| List created, before any feature code (the API services were empty skeletons) | 150 | `38b2826` (2026-11-16), merged in PR #16; the tests themselves were written in PR #2 (2026-10-08) |
| After schema, backend core, triage, fixtures, field-name fixes | 14 | PRs #8, #9, #10, #13, #14, #22 |
| After the test fixes and the triage hook | 3 | PRs #29, #30, #34 |
| After the deploy jobs (staging deployed by CI) | **0** | PR #39 (2026-11-24) |

The shrink from 150 to 0 is visible in the git history of `ci/expected-failures.json`.

### 2.1 Remaining expected failures

The list is empty since PR #39. Of the last 14 entries, ten failed because the **test**
used an old field name or an outdated expectation, not because the **code** was wrong; the
tests were brought in line with the design contract in [CLAUDE.md §5](../../CLAUDE.md)
(PRs #29 and #34, the cause of each change recorded in the pull request). One was an API
bug: request creation did not call the triage service (US-AI-02 2.2, fixed in PR #30). The
last three were the deploy jobs (US-CICD-02, PR #39).

## 3. Test types and coverage of the requirements

| ID | Test type | Tooling | Status | Section |
|---|---|---|---|---|
| D1 | Unit and acceptance tests tied to user stories | Jest; traceability matrix | Done: 117 of 154 scenarios covered (28 unit tests), the rest `test.todo` with reasons | [§4](#4-unit-tests-tied-to-user-stories-d1), [matrix](../tests/coverage/traceability-matrix.md) |
| D2 | Code coverage | c8 in CI, `coverage-report` artifact | Done: 91.8% lines | [§5](#5-code-coverage-d2), [coverage](../tests/coverage) |
| D3 | Performance tests | Jest at scale (CI); k6 against staging | Done in CI; k6 on staging | [§6](#6-performance-tests-d3-and-penetration-tests-d6), [non-functional](../tests/non-func-tests) |
| D4 | Security and database tests | Jest, Semgrep, gitleaks | Done: 28 tests pass (13 `database`, 7 `consistency`, 8 `security`; of the 41 non-functional tests) | [§7](#7-security-and-database-tests-d4) |
| D5 | Static analysis | SonarQube CE, Semgrep, gitleaks in CI | Done: gate passed | [§8](#8-static-analysis-d5), [quality](../tests/quality) |
| D6 | Penetration tests | OWASP ZAP against staging | On staging | [§6](#6-performance-tests-d3-and-penetration-tests-d6) |
| D8 | TDD evidence | expected-failures history | Done: 150 to 0 | [§2](#2-test-strategy-and-tdd-evidence-d8) |

## 4. Unit tests tied to user stories (D1)

Every acceptance test file is named after the user story it checks (`US-<area>-<n>`),
and each scenario inside it is labelled with its Given/When/Then number, so a test maps
directly to a requirement (F3, artifact traceability). The per-module cases are gathered
from each module owner and summarised in [§9](#9-results-by-module).

Two levels of test meet this requirement. The **acceptance / integration** tests drive a
story end to end through the HTTP API (most `US-*` files). The **unit** tests exercise a
single function in isolation, with no database or network: the AI triage tests
(`US-AI-01`, `US-AI-03`, `US-AI-04` scenarios 4.1–4.2 and 4.1b–4.1c, `US-AI-05`) call the pure functions
in `src/triage.js` directly and are named after their stories (see [§9.5](#95-ai-triage)).

The project's **unit tests** (one function in isolation, no database or network) are:

| Test file | Unit of code | User stories | Count |
|---|---|---|---|
| `tests/functional/US-AI-01/03/05.test.js` | the AI triage pure functions in `src/triage.js` (`suggest`, `parseModelAnswer`, `suggestAssignee`) | US-AI-01 (1.1–1.5), US-AI-03, US-AI-05 | 9 |
| `tests/unit/transitions.test.js` (PR #66) | the lifecycle transition table (`cellActors`, `TRANSITIONS`, `OPEN_STATUSES`) | US-LC-02, 03, 04, 06, 08, 09 | 9 |
| `tests/unit/guest-form.test.js` (PR #66) | `parseGuestForm` validation | US-FORM-01, 02, 03; US-I18N-03 | 10 |

These three rows are the **28 unit tests** of §1 and §3 (9 + 9 + 10). `tests/functional/US-AI-04.test.js`
mixes both kinds, so the traceability matrix counts its 5 tests apart, as "unit + integration":
4.1, 4.2, 4.1b and 4.1c call `classifyByRules` directly (unit), while 4.3 creates a request
through the API and times the guest's confirmation (integration, §9.5).

The AI triage cases are detailed in [§9.5](#95-ai-triage); the `tests/unit/` files (PR #66)
cover 18 of the 66 cases of issue #26 (1.1–1.9 and 2.1–2.9) with 19 tests; the other cases of
issue #26 are checked through the API by the acceptance tests. Every other `US-*` file in `tests/functional/`
is an **acceptance / integration** test that drives a story end to end through the HTTP API,
and the database rules (unique constraints, idempotency, history consistency) are integration
tests in `tests/nonfunctional/` ([§9.2](#92-database)). The traceability matrix marks
each test as unit or integration.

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

Figures of the latest run, on `main` at `f7fcae0` (2026-11-29, CI run [46256544577](https://github.com/Guney-Tepeli/QRest/actions/runs/46256544577)), after #75
and the other merges since the first measurement. The first run, on `main` at `eea2190`
(2026-11-24), gave 91.9% lines, 77.3% branches and 85.4% functions; the small changes since
then come from the API code added by #57, #61, #63 and #75 and are listed per module in the
[coverage README](../tests/coverage/README.md).

| Metric | Coverage |
|---|---|
| Statements | 91.82% (4563 / 4969) |
| Branches | 77.62% (503 / 648) |
| Functions | 85.53% (201 / 235) |
| Lines | 91.82% (4563 / 4969) |

The per-module table and how to read it are in [`docs/tests/coverage/`](../tests/coverage);
the per-file figures are in [`coverage-summary.json`](../tests/coverage/coverage-summary.json).

`c8@10.1.3` (dev-only, exact version) was approved by Güney in PR #31.

**The web app is not covered by these figures.** The coverage above is the API only; the
web app (`apps/web`) has no unit-test runner of its own (adding one is a new package, which
needs the team's approval), so its own behaviour — accessibility, the two languages, the
real-time guest updates — is not
in any unit or integration coverage. **The planned Playwright run on staging (the cases in
issues #42 and #56) was not carried out and will not be before the submission: it needs the
`@playwright/test` package approved (CLAUDE.md section 6), which was not requested.** So the
web app's accessibility, i18n and real-time behaviour are a **known gap**, verified only by
manual walkthrough (the P1 rehearsal), not by an automated test.

## 6. Performance tests (D3) and penetration tests (D6)

The kinds of non-functional tests, how each is run and the results are in
[`docs/tests/non-func-tests/`](../tests/non-func-tests). In short:

- **At scale, in CI:** with 10,000 seeded requests, `GET /dashboard/metrics` answers in
  140 ms (median) and 153 ms (slowest), against the 2 s limit of D-DASH-4 (§9.2).
- **Load (k6, staging):** request creation (US-AI-04), real-time latency (D-RT-1) and the
  dashboard (D-DASH-4) under load, on the warm staging instance. The request and dashboard
  scripts are in [`tests/load/`](../../tests/load); the real-time script that was run is
  [`tests/load/realtime-socketio.k6.js`](../../tests/load/realtime-socketio.k6.js)
  (moved there in #44); the results are in the non-functional folder.
- **Penetration (OWASP ZAP baseline, staging):** a passive scan of the web app and the API
  (ZAP's automation framework with
  [`results/zap/zap-plan.yaml`](../tests/non-func-tests/results/zap/zap-plan.yaml)); each medium or high alert of the first run is fixed
  or accepted with a reason in the non-functional folder. In the second run (2026-11-27) one
  medium alert was still open: the Content-Security-Policy had no `form-action` directive. It
  was added on both web sites on 2026-11-28 (Render headers), but ZAP was not run again, so
  the alert's closing is not measured. The authenticated **active** scan was not run
  within the delivery time, so these findings are the passive baseline only; the reason and
  the before/after alert tables are in the non-functional folder.

## 7. Security and database tests (D4)

The security and database tests live in [`tests/nonfunctional/`](../../tests/nonfunctional):
`security.test.js` and the database/constraint tests added in PR #22. They check, at both
the database layer (Prisma constraints) and the API layer (status code and row count),
that unique constraints hold, request creation is idempotent, passwords are stored as
Argon2id hashes, and no password, hash or server secret appears in any response. Static
secret scanning (gitleaks) and SAST (Semgrep) run on every pull request.

The database-specific results are in [§9.2](#92-database). The **auth and secret results**:
the login and role tests pass (B5); passwords are stored as Argon2id hashes; and a sweep
over eight API answers (login, staff create and list, the staff queue, a read, and the
guest create, list and read) found no password, hash, QR or JWT secret in any body, with
the guest views also omitting the idempotency key, the photo key and `assignedStaffId`.
That eight-answer sweep is in `tests/nonfunctional/database.test.js` (Zeynep, PR #22); the
database-layer checks are in [§9.2](#92-database). gitleaks and Semgrep are green on every
pull request.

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
- **QRest fits the size limit.** The repository is about **16,900 lines** of source
  on 2026-11-29 (`apps/api/src` ≈ 4.9k, `apps/web/src` ≈ 6.7k, `tests` ≈ 5.0k, `packages/shared`
  and `src` the rest; 15,500 when this was checked on 2026-11-22) — well under the 50k cap.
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
because the web app has no unit-test runner.

**Results (run on `main` at `eea2190`, 2026-11-24).** Quality gate passed; 8,824 lines
analysed; coverage 89.9%; duplicated lines 0.2%; 0 security hotspots; 10 open issues, all
major/medium or lower, none of high severity. (The 89.9% is SonarQube's coverage over its
full analysed scope, imported from the same c8 `lcov`; the 91.8% in §5 is c8's own line
coverage of the API and the bridges — the two tools count over slightly different file
sets, hence the ~2-point gap.) On `main` at `1217c8a` (2026-11-25, after #60) the quality gate passes
with 9 open issues: the dashboard `aria-hidden` issue is fixed. The first three issues (the
`Math.random` fallback and the two floating promises in the guest app) are fixed in **PR #69**.

**Latest run (on `main` at `05d9454`, 2026-11-29, CI run
[46250629031](https://github.com/Guney-Tepeli/QRest/actions/runs/46250629031)).** Quality gate
passed; 9,074 lines analysed; coverage 89.9%; duplicated lines 0.2%; 0 security hotspots;
**7 open issues**, none of high severity. From 10 to 7: #60 fixed one (9), #69 fixed three (6),
and #40 brought one (7). The new one is `apps/web/src/guest/api.ts:4`, the same trailing-slash
pattern `/\/+$/` as the accepted issues 4–7; #40 was merged after the 2026-11-24 run, so that
run did not see it. Of the 7, six are accepted with a written reason and one (8) is most
likely a false positive that the axe-core run was to check; that run was not done before the
submission (§5, known gap).
Each issue, its assessment and its mitigation (fix by the module owner, or accept with a
reason) are in [`docs/tests/quality/`](../tests/quality); the raw artifact files are in
[`docs/tests/quality/sonarqube/`](../tests/quality/sonarqube).

**On the quality gate.** The gate reports *passed*, but SonarQube's default gate checks only
**new code** against a baseline, and the first analysis on a fresh throwaway server has no
baseline — so "passed" means "no new-code violations were introduced", not "the whole
codebase is clean". The seven open issues above are the whole-of-code findings, and the coverage
figure (§5) is the whole-of-code measure that matters for D2. A gate with all-code rules
(for example a minimum 80% coverage condition) would make this explicit; it is noted as a
possible follow-up.

## 9. Results by module

Each module owner writes the results for their module: what their tests check, the
US-* stories covered, and the outcome.

### 9.1 API

The API (`apps/api`, WBS 5.3 and 5.4) is tested through HTTP. Each acceptance test calls
`createApp()` from `src/app.js`, which returns the real NestJS application, and sends
requests to it with supertest. A local PostgreSQL database is emptied and seeded again
before every test (`tests/support/setup-db.js`). So every API acceptance test is an
**integration test of one user-story scenario**: routing, guards, validation, the services
and the database together. The rules that live in plain functions (status transitions, form
validation, QR tokens, the SLA rule, the dashboard filter, token claims, passwords,
settings) are listed as **unit cases** with their stories in issue #26. Since PR #66, two
of these groups also have **unit tests**: the lifecycle transition table
(`tests/unit/transitions.test.js`, 9 tests) and the guest form validation
(`tests/unit/guest-form.test.js`, 10 tests). They call the compiled functions directly,
with no HTTP request and no database query. The shared setup still resets the database
before each test, but these tests never read from it. The other groups are tested only
through the API (§4, D1).

**Results.** Measured on 2026-11-25 on `main` at `eea2190` (after #39), against a local
PostgreSQL database with the test-only secrets of CI. The whole suite gave 230 tests:
188 passed, 0 failed, 42 `test.todo`, the same as the traceability matrix built on that
commit. After #64, #66 and #75 the suite has 253 tests (211 passed, 0 failed, 42 `test.todo`;
§1). The 23 new tests are the 19 unit tests above, 2 seed tests of #64 and 2 keyword-fallback
tests of #75. No test that passed before fails now (188 + 23 = 211). The API's part:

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
| Deployment | US-CICD-01 to 05 | 11 | 0 | 6 | The deploy jobs (US-CICD-02 2.1 to 2.3) pass since #39 (staging deployment, Güney), so `ci/expected-failures.json` is empty. The 6 `test.todo` check how the pipeline behaves and are shown by CI runs and the deployment (`docs/tests/coverage/README.md`) |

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

**Coverage of the API code.** c8 in the CI `coverage` job on `main` at `f7fcae0`
(2026-11-29; method in §5; run 46256544577, artifact `coverage-report`, also in
`docs/tests/coverage/coverage-summary.json`), lines and branches per module of
`apps/api/src`:

| Module | Lines | Branches | Note |
|---|---|---|---|
| `qr-access`, `prisma` | 100% | 88.2% / – | |
| `auth` | 99.5% | 87.7% | |
| `dashboard` | 98.9% | 85.0% | |
| `requests` | 97.3% | 81.5% | |
| `health` | 96.4% | 66.7% | |
| root files (`main.ts`, `config.ts`, ...) | 96.2% | 74.1% | |
| `admin` | 90.7% | 67.7% | `categories.service.ts` 79%: some error branches of the category update |
| `common` | 86.6% | 46.2% | `not-implemented.ts` 0%: every route is built, so nothing calls it any more |
| `triage` | 85.7% | 75.3% | The Groq client is not called without a key; §9.5 |
| `realtime` | 84.9% | 83.3% | `realtime.gateway.ts` 69%: no Jest test opens a socket (see below) |
| `storage` | 71.2% | 62.5% | `s3-storage.service.ts` 46%: the tests store photos on the local disk; the bucket (Tigris) is used only in the deployment, where it is checked by hand (next paragraph) |
| All of `apps/api` and `src/` | 91.8% | 77.6% | |

**Photo upload on staging (US-FORM-03, D-FORM-2; B1, B4).** The S3 path runs only in the
deployment, so it was checked by hand on staging. Until 2026-11-25 afternoon every guest
request with a photo answered 503 `PHOTO_STORAGE_UNAVAILABLE`, and the request was not
saved. Three causes were found and fixed one after the other:
1. The AWS SDK adds CRC32 checksum headers to every upload since version 3.729, which
   Tigris's documentation does not cover. PR #61 sends them only where an operation
   requires one (`requestChecksumCalculation: 'WHEN_REQUIRED'`).
2. The secret key in the staging service's settings did not belong to its access key id.
3. The new key had no permission on the bucket.

Causes 2 and 3 were settings in Render and Tigris, not code; Güney fixed them. Before PR
#61 the log line held only the error name, so the three looked alike. PR #61 also logs the
HTTP status of the storage service, and that told them apart.

Checked on staging after the fixes (`main` at `1706445`):

| Check | Expected | Result |
|---|---|---|
| Guest, room 101 link, from the API: request with a PNG photo | 201, request saved | 201 in 1.0 s (15:59) |
| Guest, the same request's photo through `GET /g/:qrToken/requests/:id/photo` | the same file | 200, `image/png`, byte for byte the uploaded file |
| Staff photo route `GET /requests/:id/photo` with no token | 401 (US-FORM-03 3.4) | 401 |
| Guest photo route with a wrong QR token | 401 (US-FORM-03 3.4) | 401 |
| Staff, `hkA`, opens the request and its photo (Güney) | the photo is shown | 200 |
| Guest, room 101 link, in a phone browser on a mobile network: request with a photo | the request is confirmed and the photo is stored | "Talebiniz alındı" at 16:09; the photo (JPEG, 1.9 MB) reads back with 200 through the guest route |

The anonymous request to the bucket address itself answers `AccessDenied`. The photo is
reached only through the API, as D-FORM-2 requires.

**Open points.**

- **Real-time delivery is not tested automatically.** Of the US-RT scenarios, only US-RT-05
  5.2 is an automated test. The others are `test.todo`, because they need a Socket.IO or
  EventSource client in the tests, and adding one is a new package that needs Güney's
  approval. They were checked with a script against a running API when real-time was
  built (PR #13): the handshake refused with no token, a garbage token, a refresh token
  and an expired token; own department only, managers see all; a colleague's claim and
  the guest's status within 2 s; both departments after a category change; one SLA alert
  per request within 60 s. This is the main gap of the API tests. Since 2026-11-25 the
  delivery time also has automated evidence outside Jest: the k6 script
  `realtime-socketio.k6.js` connected 50 staff clients to `/staff` on staging, and all
  600 `request.created` events arrived, p95 139 ms against the 2 s limit (D-RT-1;
  `docs/tests/non-func-tests/`). It measures delivery, not the department and token
  rules above. An end-to-end Playwright run on staging would cover the screens, but it was
  not carried out before the submission (§5, known gap).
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
  URL without a login; checked by hand on staging, see "Photo upload on staging" above),
  US-AUTH-05 5.1 (the stored hash, which Zeynep's database tests in
  PR #22 check at the database level), and US-FORM-04 4.3 (a frontend test).
- **Performance** of the API was measured with k6 against staging on 2026-11-25, on a warm
  instance (§6, `docs/tests/non-func-tests/`):
  - guest request creation: a burst of 1,025 requests in 2 minutes, p95 1.51 s and no
    error; with the model in the loop, p95 629 ms (US-AI-04, limit 5 s);
  - real-time delivery: p95 139 ms with 50 staff clients (D-RT-1, limit 2 s);
  - dashboard: p95 770 ms for one manager, but **6.09 s for ten managers** calling the
    heaviest query without a pause (D-DASH-4, limit 2 s). The query itself takes about
    150 ms in CI, so the limit is the CPU of the single free Render instance. A short
    cache of the period metrics or a paid instance would fix it; both are recorded as
    known limits, not done for this delivery.
- **HTTP security headers on the API: fixed** (OWASP ZAP baseline on staging, §6, all
  low risk). The scan of 2026-11-25 found `X-Powered-By: Express`, and no
  `X-Content-Type-Options` or `Strict-Transport-Security`. PR #63, merged 2026-11-26:
  - turns `X-Powered-By` off on both Express apps;
  - sets `X-Content-Type-Options: nosniff` and `Strict-Transport-Security: max-age=31536000`
    on every answer;
  - does both in `http-app.ts`, so the test suite runs the same app as the server. This
    file was chosen over `main.ts`, which only starts the server;
  - adds no new package.

  Checked on staging after the deploy: `/health`, `/categories` and an unknown route (404)
  carry both headers and no `X-Powered-By`. The ZAP re-run with the alerts before and after
  is in [`docs/tests/non-func-tests/`](../tests/non-func-tests/README.md). The web app's
  headers (CSP, anti-clickjacking) are set in the hosting (Güney).

### 9.2 Database

Owner: Zeynep (WBS 5.2: Prisma schema, migrations, seed). The database tests are in
[`tests/nonfunctional/`](../../tests/nonfunctional), next to Abed's security and reliability
tests, and use only the shared fixtures; Abed reviews them as the owner of `tests/`. They
run in CI on every pull request against a PostgreSQL 16 service container, with the database
reset before each test. The D1 mapping of every case to its story is in issue #48.

| File | Tests | Checks | Stories | Result |
|---|---|---|---|---|
| [`database.test.js`](../../tests/nonfunctional/database.test.js) (PR #22) | 13 | unique constraints, idempotent creation, password storage, no secret in any answer | US-ADMIN-01 1.2, US-ADMIN-02 2.2, US-LC-08, US-FORM-04 4.2, US-AUTH-05 5.1 and 5.2, US-QR-04 | 13 / 13 pass |
| [`consistency.test.js`](../../tests/nonfunctional/consistency.test.js) (PR #47) | 7 | `Request` timestamp copies, status and assignee equal `RequestHistory` | US-LC-05, US-LC-07, US-LC-10, US-AI-02; components.md 5.1 | 7 / 7 pass |
| [`seed.test.js`](../../tests/nonfunctional/seed.test.js) (PR #45, #64) | 9 | seed modes and passwords; English category names | US-AUTH-01, US-AUTH-05, US-ADMIN-02, US-ADMIN-03, US-ADMIN-05, US-CICD-05 5.2, US-I18N-02 2.2 | 9 / 9 pass |
| [`dashboard-scale.test.js`](../../tests/nonfunctional/dashboard-scale.test.js) (PR #46) | 1 | 10,000 seeded requests, dashboard latency | D-DASH-4, US-DASH-01 | pass |

#### Constraints, idempotency and secrets (D4, B3)

Every rule is tested at **two layers**. At the database layer, Prisma writes the second row
directly and PostgreSQL must refuse it (error P2002), so the rule holds even if the API had a
bug. At the API layer, the route must answer with the right code and leave exactly one row.
The existing acceptance tests (US-ADMIN-01 1.2, US-ADMIN-02 2.2) check only the status code;
these also count the rows.

| Rule (schema) | Database layer | API layer |
|---|---|---|
| One username (`User.username @unique`) | second `hkA` refused | 409 `ALREADY_EXISTS`, one `hkA`, password hash unchanged |
| One room number (`Room.roomNumber @unique`) | second `101` refused | 409 `ALREADY_EXISTS`, one room `101` |
| One rating per request (`Rating.requestId @unique`) | second rating refused | second rate 409, one rating with the first score |
| Idempotent creation (`@@unique([roomId, idempotencyKey])`) | same room + key refused; same key in another room and NULL keys allowed | same `clientRequestId` twice: 201 then 200 with the same id; two parallel submits: one row; another room: a new request |

The parallel case does not depend on timing: `RequestsService.create` inserts with
`ON CONFLICT ("roomId", "idempotencyKey") DO NOTHING` and then reads the existing row, so the
unique index decides.

Passwords and secrets: an account created through `POST /admin/staff` is stored as an
Argon2id hash (`$argon2id$…`) that verifies, never as plain text (US-AUTH-05 5.1, a
`test.todo` until now). Eight answers (login, staff create and list, staff queue, staff read,
guest create, list and read) contain no seed password, no hash, no QR or JWT secret. The guest
views also leave out the idempotency key, the photo storage key and `assignedStaffId`
(US-AUTH-05 5.2, US-QR-04).

**Finding (fixed).** While PR #22 was written, `US-AUTH-05` scenario 5.2 in `tests/functional/`
was on the expected-failures list. It failed on the test, not the code: its request body sent
`role: 'staff'` and `department`, while the design contract uses `STAFF` and `departmentId`
(CLAUDE.md section 5), and the secret test above, sending the right body, found no leak. Abed
corrected the body in PR #29, and the scenario left `ci/expected-failures.json` there; it now
passes on `main`.

#### Consistency of the time columns (components.md 5.1)

`RequestHistory` is the source of truth for the time metrics. The columns `firstAssignedAt`,
`startedAt`, `completedAt` and `cancelledAt` on `Request` are copies for single-request reads,
and components.md 5.1 promises a test that keeps them equal. In `consistency.test.js` every
request is **driven through the API** (guest create, claim, release, start, complete, rate,
guest and manager cancel, manager assign and reassign, priority change), so it checks what
`RequestsService` and `RequestLifecycleService` actually store, not fixture rows. For each
request:

- `createdAt`, `firstAssignedAt`, `startedAt`, `completedAt` and `cancelledAt` equal the
  first `CREATED`, `ASSIGNED`, `IN_PROGRESS`, `DONE` and `CANCELLED` records;
- `status` equals the last status record, and `assignedStaffId` the last assignment record;
- `Rating.createdAt` equals the `RATED` record;
- the first record is the guest's `CREATED` record.

A release and a second claim keep the first claim time (US-LC-10 10.2), and a priority change
writes a history record with no status, which the check skips correctly. One SQL pass over the
whole table finds **0 mismatches**, here and over the 10,000 generated requests below. The one
write path, the one transaction and the one clock of components.md 5.1 hold.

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
and logs in through the API to check which passwords work (7 tests, PR #45). Two more tests
(PR #64) check that the demo categories have English names in `nameEN`, and that a database
seeded with the old keys (`housekeeping`, `technical`, `roomService`) is renamed in place,
keeping the category ids and their requests (9 tests in all).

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

The guest app (WBS 5.5, `apps/web/src/guest/`) is the page a guest opens from the room's QR
link, with no app and no login: it shows the room's requests, the new-request form (category,
description, optional photo), the status screen with live updates, cancellation and rating, in
Turkish or English. It holds no business rule of its own: the room comes only from the QR
token, and every check (token, room, 24-hour window, status, photo type and size) is done by
the API, which answers 401, 403 or 400 with a code from `ApiErrorCode` / `FieldErrorCode`;
the app turns the code into a TR or EN sentence.

The guest app was first built against a mock (PR #12) and moved to the real API in PR #40
(branch `feat/guest-real-api`, merged on 2026-11-26 and deployed to staging). The rows marked "PR #40" below
were checked on that branch.

**How the module is checked.**

| Check | What it covers | Stories | Result |
|---|---|---|---|
| Acceptance tests of the API the guest app calls (`tests/functional/`) | Token resolution, the room's list, form validation, photo, create and repeat, cancel, rate, the guest stream with an invalid token | US-QR-01, US-QR-02, US-FORM-01 to 04, US-LC-01, US-LC-06, US-LC-08, US-RT-04, US-RT-05 5.2 | 27 of 31 scenarios covered by a passing test ([matrix](../tests/coverage/traceability-matrix.md)); `test.todo`: US-FORM-03 3.4, US-FORM-04 4.3, US-RT-04 4.1 and 4.2. See [§9.1](#91-api): they test the API, not the page |
| `US-I18N-02` scenario 2.1 | TR and EN message files have the same keys and no empty value, including every `guest.*` key and the sentence of each error code | US-I18N-02 | Passes (426 keys on PR #40) |
| Contract check against the API code | Each route, body and answer the page uses (`qr-access/`, `requests/` with `guest-form.ts` and `guestRequestJson`, the SSE route) compared with `guest/api.ts`; reviewed by Güney on PR #40 | B1 | 4 defects found and fixed, listed below |
| Type check and production build | `tsc --noEmit` and `vite build` of `apps/web`; mocks are opt-in and not part of a production build (CLAUDE.md section 5) | — | Pass (2026-11-25) |
| Closed stream against a stub API | Headless Chrome, Vite dev server and a stub whose `/stream` answers 401 or 500 | US-RT-05 5.2 | Pass (2026-11-25): 401 then `resolve` 401 shows the invalid-room screen; 500 shows "Live updates stopped" with a retry button |
| Manual run against the real API (local) | The ten steps below, in Chrome, local API on PostgreSQL 16 with the demo seed | B1, US-QR-01, US-QR-02, US-FORM-01, US-FORM-03, US-FORM-04, US-LC-06, US-LC-08, US-RT-04, US-RT-05 5.2 | Pass (2026-11-25  PR #40 at `19c6c50`): 10 of 10 |
| End-to-end and accessibility on staging (Playwright; axe-core if approved, CLAUDE.md section 6) | Keyboard use, labels, announced status changes, contrast, language choice | US-A11Y-01, 02, 04, US-I18N-01, US-I18N-02 2.3 (2.2 is covered by the seed test of #64), US-I18N-04 | **Not run before the submission (§5); known gap** |

**Manual run against the real API (2026-11-25).** The guest steps were done in the guest
page. The staff steps (claim, start, complete as `hkA`), the room deactivation (`admin1`),
the repeated create and the photo upload were sent to the API directly from the browser,
not through the staff screens. Room links came from `POST /admin/rooms/:number/qr`.

| # | Step | Stories | Result |
|---|---|---|---|
| 1 | Open the room 101 link | US-QR-01 1.1 | Pass: no login, "Room 101" |
| 2 | Create a request (Housekeeping, "Could I get two extra towels?") | US-FORM-01, US-FORM-04 4.1 | Pass: `POST /g/:qrToken/requests` 201, status screen, stream 200 |
| 3 | Same body and `clientRequestId` twice | US-FORM-04 4.2 | Pass: 201, then 200 with the same `id`; one request in the list |
| 4 | List and detail | US-QR-02 2.2 | Pass |
| 5 | Photo (multipart PNG) | US-FORM-03 3.1 | Pass: 201, `GET` of `photoUrl` 200 `image/png`, thumbnail on the status screen |
| 6 | Claim, start, complete as `hkA` | US-RT-04 4.1, US-LC-06 6.2 | Pass: Assigned, In progress, Done arrive without a reload; the cancel button goes away after start |
| 7 | Rate 5 with a comment | US-LC-08 8.1 | Pass: `POST .../rate` 200 |
| 8 | Cancel a CREATED request | US-LC-06 6.1 | Pass: in-page confirmation, `POST .../cancel` 200 |
| 9 | Changed token | US-QR-01 1.2 | Pass: `resolve` 401, invalid-room screen |
| 10 | Room 102 deactivated while its status screen is open, then the API process stopped and started | US-RT-05 5.2, US-QR-01 1.4 | Pass: "Connection lost · reconnecting…" while the API is down; on restart `stream` 401, `resolve` 401, invalid-room screen |

Not covered by the run: a photo over 5 MB (413), the TR/EN switch in the page (both category
lists were read from the API), events of another room (US-RT-04 4.2), the 24-hour window.

The guest app's own test cases, one line each with its US-* story and expected result, are
listed for Abed in issue #56 (D1). The web app has no unit-test runner; adding one needs
Güney's approval (CLAUDE.md section 6), so these cases are checked by the acceptance tests
and the manual walkthrough; the planned Playwright run on staging was not carried out before
the submission (§5, known gap).

**Defects found when the guest app moved to the real API.** Güney's review of PR #40 found
all four (the last two as optional points); they were fixed in commit `19c6c50`:

| # | Defect | Effect before the fix | Fix |
|---|---|---|---|
| 1 | The status screen read `firstAssignedAt`, which the guest answer (`guestRequestJson`) does not carry | The "Assigned" step showed a time in the mock and none with the real API | The step shows no time, in the mock too (components.md section 4) |
| 2 | A stream closed by an HTTP error (401 for an invalid or deactivated room) was shown as a dropped connection | The guest saw "reconnecting" forever, because the browser does not retry a closed `EventSource` | The token is checked again: invalid-room screen on 401, otherwise "Live updates stopped" with a retry (US-RT-05 5.2) |
| 3 | A photo refused with 413 was mapped by its code (`VALIDATION_FAILED`) first | A generic form error instead of the photo sentence | 413 is mapped before the code (US-FORM-03 3.3) |
| 4 | The description was counted in UTF-16 units (`.length`, `maxLength`); the API counts code points | With emoji, the counter and the 500 limit disagreed with the API | Counted in code points, as `guest-form.ts` does (US-FORM-02 2.2) |

None of these was an API defect: in each case the API matched `components.md` and the page
did not. The mock answers like the API, so the page runs the same code with and without it.

**Known limits and findings.**
- The English category names were the seed keys (`housekeeping`, `roomService`,
  `technical`), and the page shows `name` as the API sends it (US-I18N-02 2.2). Raised with
  Güney and Zeynep; **fixed in #64** (Zeynep): the seed now writes `Housekeeping`,
  `Room service` and `Technical` and renames the old keys in place (§9.2).
- The local API has no Groq key, so in the local run the water-leak request got NORMAL
  priority from the keyword rules (§9.5). On staging the key works since the key fix of
  2026-11-25: the model probe reached the model in 24 of 24 requests, p95 629 ms
  ([non-functional tests](../tests/non-func-tests/README.md)).
- The photo upload also works on staging, checked on 2026-11-25 after the photo storage key
  fix ([§9.1](#91-api)): create with a photo 201, the guest's and the staff's read of the
  photo 200.
- Deactivating a room does not end its open guest stream; the guest page notices only when
  the connection drops. Ctrl+C on the API stops listening but keeps open SSE connections, so
  step 10 needed `pkill -9 -f dist/main.js`.

_Issue #15: D7 (this section), B1, E2. Written with the help of an AI coding agent
(Claude Code), which ran the manual steps in the browser while Azra and Nehir watched, and
drafted the text; the author checked every row against the code, the run and PR #40 (E2,
E4)._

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
| End-to-end and accessibility on staging (Playwright; axe-core if approved, CLAUDE.md section 6) | The use cases of the screens, keyboard use, contrast, text instead of colour alone | US-A11Y-01 to 05, US-I18N-01, US-I18N-02 2.3 | **Not run before the submission (§5); known gap** |

The screens' own test cases, one line each with its US-* story and expected result, are
listed for Abed in issue #42 (D1). The web app has no
unit-test runner; adding one needs Güney's approval (CLAUDE.md section 6), so these
cases are checked by the acceptance tests and the manual walkthrough; the planned Playwright
run on staging was not carried out before the submission (§5, known gap).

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
  (US-AI-02, US-AI-03) were seen on the mock only. Their check against the real API was to be
  a Playwright run on staging (case 4.6 of #42) that was not carried out before the submission
  (§5), so it remains a known gap.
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
| US-AI-04 | 4.1b–4.1c | `classifyByRules` returns the real English `nameEN` (`Technical`, `Room service`) from the keyword fallback, so an offline / rate-limited request still gets a category (#75) | unit |
| US-AI-04 | 4.3 | the guest confirmation returns within 5 s even when the AI path runs (D-AI-3) | integration |
| US-AI-05 | 5.1 | only the description + category names reach the model — never the room, photo or guest id | unit |
| US-AI-06 | 6.1 | `/triage/eval` reports category accuracy and HIGH-recall per language over ≥100 samples | integration |
| US-AI-02 | 2.1–2.4 | the suggestion is applied without taking control (priority order, guest category kept, re-categorise, lower priority) | integration |

All of these pass. US-AI-02 **2.2** (the backend storing the suggestion on a new request)
was fixed in Nisanur's PR #30, and **2.3** (a test bug — it matched a history record by a
`type` field that does not exist) in the test PR #34; both are merged. `ci/expected-failures.json`
is now empty — every acceptance test was removed from it as it turned green: the AI tests in
PRs #10, #29, #30 and #34, the whole list in PRs #8, #9, #10, #13, #14, #22, #29, #30, #34 and
#39 (§2).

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


## 10. Important tests and how to read the results

The suite has 253 tests. The ones below matter most, because each guards a rule that would
hurt a guest, a hotel or the data if it broke. For each: what it shows, its result on
`main` (29.11.2026, CI at `f7fcae0`), and how to read it.

| Test | What it shows | Result | How to read it |
|---|---|---|---|
| `US-QR-01` 1.2–1.4, `security`: tampered QR token | A changed, forged or malformed room token, or one for a removed room, gives 401, and no request is created | pass | The guest has no log-in: the signed token is the only thing that ties a request to a room. If it failed, anyone could send requests for any room. |
| `US-QR-02` 2.1, `security`: room from the token | A `room` field in the body is ignored; the room comes only from the token (D-QR-2) | pass | Together with the test above, this is why one guest cannot see or create another room's requests (2.2 checks the list). |
| `US-AUTH-04` 4.1–4.3: roles | No token 401, the wrong role 403, a token edited to say admin 401 | pass | The interface hides what a role cannot do, but the API checks every call itself (CLAUDE.md section 5). The 403 shows the role check; the 401 on an edited token shows the signature check. |
| `US-LC-09`: forbidden transitions | Every status change not in the transition table gives 409, one test per forbidden cell | pass | The lifecycle is a state machine. Covering every forbidden cell, not a sample, means no request can skip a step, for example from CREATED straight to DONE. |
| `reliability`: two claims at the same moment | Two staff claim one request in parallel: one 200, one 409, one owner | pass | This is the race a busy morning creates. It shows the claim is atomic in the database, not only checked in code. |
| `database` + `US-FORM-04` 4.2: idempotent creation | The same submit twice, or in parallel, gives one request (201, then 200) | pass | A guest on a weak connection may press "Send" twice. The unique index decides, so the result does not depend on timing. |
| `consistency`: time columns against the history | For every request driven through the API, the time copies on `Request` equal the `RequestHistory` records; 0 mismatches over the whole table and over 10,000 seeded requests | pass | The dashboard's numbers come from the history. A mismatch would make the metrics disagree with what staff saw. |
| `US-AI-04` 4.3, `reliability`: AI never blocks | The guest's confirmation arrives within 5 s even when the AI path runs; without a model the keyword rules answer (4.1, 4.2) | pass | AI is a suggestion, never a dependency. On Groq's free plan the model can be rate-limited; the guest still gets an answer. |
| `US-AI-01` 1.5: HIGH safety net | A model answer of NORMAL becomes HIGH when the text has a HIGH keyword (flooding, sparks, smoke) | pass | Missing an emergency costs more than a false alarm (D-AI-4), so the rules can only raise a priority, never lower it. |
| `dashboard-scale`: 10,000 requests | `/dashboard/metrics` answers in 140 ms median, 153 ms slowest; the limit is 2,000 ms (D-DASH-4) | pass | The query itself is fast: 140 ms median for three months of data, measured without network. At this size PostgreSQL reads the history table in full; the index on `RequestHistory(requestId, newStatus, createdAt)` is for a much larger history (§9.2). On staging, one manager gets 770 ms at p95; ten managers refreshing without a pause get 6.1 s, because of the free instance's CPU (§6). |
| `US-AUTH-05` 5.1, 5.2, `security`: no secret leaks | Passwords are Argon2id hashes; no answer contains a password, a hash, a server secret or the idempotency key | pass | Together with gitleaks over the whole history (0 secrets), this is the evidence for B6. |
| `ci/expected-failures.json` history | The suite was written before the code (PR #2): 150 tests failed by design; today 0 | 150 to 0 | This is the TDD evidence (D8). The list could only get shorter, so every feature had to turn its own tests green. |

**How to read the results as a whole.**

- **Green means the acceptance criteria hold, not only that the code runs.** Each test is a
  Given/When/Then scenario from `docs/requirements/`, and the
  [traceability matrix](../tests/coverage/traceability-matrix.md) shows which scenario each
  one checks. All 117 automated scenarios pass.
- **The 37 scenarios left as `test.todo` (42 entries) are known gaps, not hidden failures.** Each is written down
  with the reason it is not automated:
  - it needs a browser: accessibility and languages;
  - it needs a socket client: real-time;
  - it needs a CI or deployment event: CI/CD;
  - it needs data or a check outside the suite: US-AI-06 6.2 (a real, independently labelled
    set of requests) and US-FORM-03 3.4 (photos not public, checked by hand on staging, §9.1).

  The matrix lists them; the browser ones were to be covered by a Playwright run on staging
  that was not carried out before the submission (§5, known gap).
- **Coverage tells where the tests did not go.** 92% of the API's lines run under the tests.
  The lower figures, `storage` (71%) and the branch figure (78%), point to code that runs only
  in the deployment (the S3 client) or only on rare errors. That is where a bug would most
  likely hide, and why the staging checks matter
  ([coverage](../tests/coverage/README.md)).
- **Non-functional limits are taken from the design decisions.** A pass in CI means the
  rule holds without network or load. The staging runs (k6, ZAP) show the same rules on
  the deployed system ([non-functional tests](../tests/non-func-tests/README.md)).
- **SonarQube found no high-severity issue.** Of the ten medium or low issues of the first
  run, four are fixed by their owners; the seven open today (one came with #40) are accepted
  with a reason or wait for the axe-core check ([quality](../tests/quality/README.md)).

---

_Issue #15: D7 (this report), D8 (§2, TDD evidence). Generated with the help of an AI
coding agent (Claude Code); the author reviewed and edited the content (E2, E4)._
