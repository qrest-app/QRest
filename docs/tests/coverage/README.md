# Test coverage: requirements and code

This folder answers two questions: which tests cover which requirements, and how much of the
requirements and of the code the tests cover. The full Software Testing Report is
[`docs/testing/REPORT.md`](../../testing/REPORT.md).

| File | What it is |
|---|---|
| [`traceability-matrix.md`](traceability-matrix.md) | Every user story (US-*) and acceptance scenario of `docs/requirements/`, the test file that checks it, and the result |
| [`coverage-summary.json`](coverage-summary.json) | Code coverage per file, as c8 wrote it in CI |
| This README | The figures and how to read them |

The code coverage figures (section 2) and `coverage-summary.json` come from the latest CI run
on `main`, at `f7fcae0` (2026-11-29), CI run [46256544577](https://github.com/Guney-Tepeli/QRest/actions/runs/46256544577), artifact `coverage-report`.
The requirements figures (section 1) come from the traceability matrix, reconciled with the CI
run on `main` at `a948482` (253 tests). The first measurement was on `main` at `eea2190`
(2026-11-24, CI run [45273611410](https://github.com/Guney-Tepeli/QRest/actions/runs/45273611410)):
lines 91.9%, branches 77.3%, functions 85.4%.

**Re-checked on 2026-11-25** on `main` at `1217c8a`, after #57, #61, #60 and #49 (CI run
[45647847952](https://github.com/Guney-Tepeli/QRest/actions/runs/45647847952)): the same tests, all passing; lines 91.7% (4,532 of 4,940),
branches 77.1% (494 of 641), functions 85.4% (199 of 233). The only file that changed is
`storage/s3-storage.service.ts` (PR #61 added the HTTP status to the storage error log, a
path that runs only against the bucket and was checked by hand on staging, REPORT section 9.1).
Since then #57, #61, #63 and #75 changed API code; the tables below are the `f7fcae0` figures. Modules
that changed from `eea2190`: root files, `requests`, `triage`, `realtime` (branches) and `storage`.

## 1. Requirements coverage

The requirements are 62 user stories with 154 acceptance scenarios (Given/When/Then), in
[`docs/requirements/`](../../requirements). Each test file is named after its story
(`tests/functional/US-LC-05.test.js`), and each test names its scenario ("Scenario 5.2").
[`ci/traceability-matrix.js`](../../../ci/traceability-matrix.js) reads both sources and
builds the matrix:

```bash
pnpm test --json --outputFile=jest-results.json
node ci/traceability-matrix.js jest-results.json > docs/tests/coverage/traceability-matrix.md
```

| Measure | Value |
|---|---|
| Tests run | 253: 211 passed, 0 failed, 42 `test.todo` (29.11.2026, CI on `main` at `a948482`, after #64, #66 and #75) |
| Scenarios covered by a passing test | **117 of 154 (76.0%)** |
| Scenarios with a failing test | 0 |
| Scenarios with no test at all | 0 |
| Scenarios written as `test.todo` only | 37 |
| Stories with every scenario covered | 41 of 62 (66.1%) |
| Stories with at least one passing test | 50 of 62 (80.6%) |

| Area | Scenarios | Covered | Coverage |
|---|---|---|---|
| Request lifecycle (US-LC) | 22 | 22 | 100% |
| Administration (US-ADMIN) | 18 | 18 | 100% |
| Dashboard (US-DASH) | 15 | 15 | 100% |
| Log in and roles (US-AUTH) | 11 | 11 | 100% |
| Guest access by QR (US-QR) | 11 | 11 | 100% |
| AI triage (US-AI) | 17 | 16 | 94.1% |
| Guest form (US-FORM) | 11 | 9 | 81.8% |
| CI/CD (US-CICD) | 17 | 11 | 64.7% |
| Languages (US-I18N) | 9 | 3 | 33.3% |
| Real-time (US-RT) | 12 | 1 | 8.3% |
| Accessibility (US-A11Y) | 11 | 0 | 0% |

**How to read it.**
- **The server side is covered completely.** Every scenario of the five backend areas has a passing test (lifecycle, administration, dashboard, log-in and roles, QR access).
- **The gaps are on purpose and recorded.** All 37 open scenarios exist as `test.todo`: the check is written down but not automated. Each one waits for a tool the suite does not have yet:
  - **Accessibility and languages (US-A11Y, US-I18N):** they are checked on rendered pages, which needs a browser: Playwright and axe-core, in an end-to-end run on staging that was not carried out before the submission (REPORT section 5). US-I18N-02 2.1 and 2.2 and US-I18N-03 3.1 are covered without a browser (#64, #66).
  - **Real-time (US-RT):** the deliveries need a Socket.IO or EventSource client inside the tests. That is a new package and needs Güney's approval. Until then they are checked by hand against a running API (REPORT section 9.1).
  - **CI/CD (US-CICD):** the six open scenarios check how the pipeline itself behaves:
    - a regression blocks the merge, and the expected-failures list only gets shorter (1.2 to 1.4);
    - an unhealthy version does not replace a healthy one (2.4);
    - `/health` with the database unreachable (3.2);
    - separate data in staging and production (5.1).

    They are shown by CI runs and by the deployment, not by a Jest test. Staging has been deployed by the pipeline since 2026-11-24 (#39), production since the tag `v1.0.0` (2026-11-28).
  - **AI and the form:**
    - US-AI-06 6.2: model quality on a real, independently labelled set;
    - US-FORM-03 3.4: a photo URL without log-in (checked by hand on staging on 2026-11-25: 401 without a token, REPORT section 9.1);
    - US-FORM-04 4.3: a connection problem in the browser.
- **No scenario has a failing test, and none has no test at all.** `ci/expected-failures.json`, the list of tests that may fail, is empty. The acceptance suite was written before the code (PR #2, 150 failing by design) and now passes completely.

## 2. Code coverage

Measured with **c8** over the whole test run, in the CI `coverage` job (REPORT section 5).
c8 maps the compiled API back to the TypeScript source with source maps, so the figures are
per file of `apps/api/src`.

| Metric | Coverage |
|---|---|
| Lines / statements | **91.8%** (4,563 of 4,969) |
| Branches | **77.6%** (503 of 648) |
| Functions | **85.5%** (201 of 235) |

| Module (`apps/api/src/...`) | Lines | Branches | Functions |
|---|---|---|---|
| `qr-access` | 100% | 88.2% | 100% |
| `prisma` | 100% | — | 0% (1 function) |
| `auth` | 99.5% | 87.7% | 100% |
| `dashboard` | 98.9% | 85.0% | 100% |
| `requests` | 97.3% | 81.5% | 91.8% |
| `health` | 96.4% | 66.7% | 100% |
| root files (`main.ts`, `config.ts`, ...) | 96.2% | 74.1% | 100% |
| `admin` | 90.7% | 67.7% | 85.4% |
| `common` | 86.6% | 46.2% | 71.4% |
| `triage` | 85.7% | 75.3% | 76.9% |
| `realtime` | 84.9% | 83.3% | 66.7% |
| `storage` | 71.2% | 62.5% | 50.0% |

SonarQube reads the same report and shows 89.9% (`../quality/`). It counts lines and
conditions together, so the two numbers differ slightly.

**How to read it.**
- **Lines (92%) are higher than branches (78%).** The tests drive every route through its main paths. The branches they miss are mostly rare error paths:
  - a database or storage failure in the middle of a request;
  - malformed settings at start-up;
  - some validation branches of the category update in `admin`.
- **The lowest modules have known reasons.**
  - `storage` (71%): the tests store photos on the local disk, so the S3 (Tigris) client runs only in the deployment.
  - `realtime` (85%) and `triage` (86%): the socket gateway has no automated client, and the Groq client is not called without a key. The tests use the keyword rules, so the model path is covered by unit tests of the parsing only.
  - The S3 path was checked by hand on staging on 2026-11-25, after the fixes in PR #61 and in the storage key settings: upload 201, read back 200 by the guest and by staff (REPORT section 9.1). An end-to-end Playwright run on staging was planned for the remaining paths, but it was not carried out before the submission (REPORT section 5).
- **The web app (`apps/web`) is not in the figure.** It has no unit-test runner; adding one needs Güney's approval (CLAUDE.md section 6). Its behaviour is checked by:
  - the acceptance tests of the API it calls;
  - the contract check against the API and the manual runs (REPORT sections 9.3 and 9.4);
  - the planned Playwright run on staging, which was not carried out (REPORT section 5).
- **`src/qr-token.js` shows 0%.** It is a stub from the test-first phase (PR #2) that nothing calls any more. The API's own QR code (`qr-access`) is at 100%; the stub is removed in the repository clean-up before the submission (C7).
