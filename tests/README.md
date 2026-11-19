# QRest — Test Suite (QA deliverable)

Owner: Abed (AI & QA/Testing Engineer). This directory holds the acceptance
tests derived from the user stories in `docs/requirements/`.

## The one thing to understand first

**These tests are written to FAIL right now, on purpose.** The features are not
built yet. Each test asserts the behaviour a user story requires; it runs
against empty stubs in `src/` and fails on a clear assertion mismatch
(`expected 401, got 200`). As Nisa and the team implement each feature, its
tests flip from red to green. This is test-first (acceptance-test-driven)
development, and it is what the task asked for: *"tests must run and FAIL
(features are not built yet)."*

A failing test here is a success. A test that *errored* (crashed) rather than
*failed* (asserted) would be a defect — the suite is deliberately free of those
(see "Why failures, not errors" below).

## How to run

The functional suite is backed by a real PostgreSQL database (through Prisma),
so it needs the schema applied and the Prisma client generated first. CI does
all of this; locally it is:

```bash
pnpm install
pnpm --filter @qrest/api prisma migrate deploy   # apply the schema
pnpm --filter @qrest/api prisma generate          # generate @prisma/client
pnpm test                                         # everything, --runInBand
```

`pnpm test` runs Jest with `--runInBand` (one worker). The suite shares one
database and resets it before every test (see below), so the tests must not run
in parallel. A `DATABASE_URL` pointing at a disposable Postgres is required.

k6 load tests are run separately (they need a running backend):

```bash
k6 run -e BASE_URL=... tests/load/request-create.k6.js
```

## Layout

```
tests/
  functional/      one file per backend user story  (US-<AREA>-<NN>.test.js)
  frontend/        i18n + accessibility stories (placeholders, see below)
  nonfunctional/   security + reliability quality-attribute tests
  load/            k6 load-test scripts (performance targets)
  support/         shared helpers and fixtures (token builders, logins, accounts)
src/
  app.js           STUB Express app exposing every route the tests hit
  qr-token.js      STUB HMAC token helpers
  triage.js        STUB AI triage functions
```

## Test fixtures and database isolation (Part 2)

The functional tests do not rely on ambient seed data or on `?seed=` query
params. Each test builds exactly the rows it needs through
`tests/support/fixtures.js`, which writes **directly to the database via
Prisma** — never through the API — so a test's setup never depends on the
feature under test.

**Isolation.** `tests/support/setup-db.js` is wired in through Jest's
`setupFilesAfterEach`-style hook and calls `resetDatabase()` in a `beforeEach`,
truncating every table and recreating the seed before each test. Combined with
`--runInBand`, tests never see each other's rows. Because the reset is
per-test, each test may create its own objects freely; destructive tests
(removing a room, deactivating a staff account) act on objects they created, not
on shared seed rows.

**Contract** (`tests/support/fixtures.js`). The fixtures mirror
`apps/api/prisma/seed.ts`; seed ids are uuids that change on every reseed, so
tests reference rows through the helpers, never by hard-coded id strings:

| Export | Purpose |
|---|---|
| `resetDatabase()` | truncate + reseed; refreshes the id cache (called by the setup hook) |
| `departmentId(name)` | seeded department id — `'housekeeping' \| 'technical' \| 'roomService'` |
| `userId(username)` | seeded user id — `admin1 / mgr1 / hkA / hkB / techA` |
| `categoryId(nameEN)` | seeded category id by English name — `'housekeeping' \| 'technical' \| 'roomService'` |
| `roomId(roomNumber)` | seeded room id — `'101' \| '102'` (room numbers are **strings**) |
| `createRequest(opts)` | insert a Request plus the RequestHistory (and Rating) rows to reach a status; returns the row |
| `createRoom(number, opts?)` | insert a room not in the seed (for destructive room tests) — **added to the contract** |
| `createStaff(username, opts?)` | insert a user not in the seed (for destructive staff tests) — **added to the contract** |
| `seedVariant(name)` | add a named dataset on top of the fresh seed (dashboard / triage scenarios) |
| `disconnect()` | `prisma.$disconnect()` (called in the setup hook's `afterAll`) |

`createRequest` options (all optional) and their defaults:

```
roomNumber='101', category='housekeeping', status='CREATED',
assignee=null, priority='NORMAL', createdAt=<now>,
firstResponseMinutes=2, resolutionMinutes=10, ratingScore=5, …
```

It writes the history chain for `CREATED → ASSIGNED → IN_PROGRESS → DONE → RATED`
up to the requested `status` (and a `CANCELLED` branch), timing each record off
`createdAt` so SLA/metric assertions are deterministic. `assignee` takes a
seed username (`'hkA'`), resolved to its id internally.

`seedVariant` names in use: `frt-4-res-20`, `with-noise`, `dist-5-3-2`,
`one-at-2330`, `ratings-5-4-3`, `no-ratings`, `a4-b1`,
`released-A-finished-B`, `breach-2-of-10`, `oct-1-2-3`, `combo`, `empty`,
`mixed-priorities`, `room101-had-requests`. Each is self-contained (it seeds
everything its test asserts on, on top of the fresh base seed).

Two helpers, `createRoom` and `createStaff`, were added beyond Güney's listed
contract so the two destructive admin tests can own their objects
(US-ADMIN-01 1.3, US-ADMIN-02 2.4); both are additive and documented here.

## Story → file coverage

Every user story in `docs/requirements/` has a test file. Each Given/When/Then
scenario is one `test()` (or one row of a parameterized test).

| Requirement file | Stories | Where |
|---|---|---|
| backend-qr-access | US-QR-01..04 | `functional/` real Supertest tests |
| backend-auth | US-AUTH-01..05 | `functional/` real Supertest tests |
| backend-request-lifecycle | US-LC-01..11 | `functional/` real Supertest tests |
| request-form | US-FORM-01..04 | `functional/` (4.3 is a frontend todo) |
| manager-dashboard | US-DASH-01..07 | `functional/` real Supertest tests |
| hotel-administration | US-ADMIN-01..05 | `functional/` real Supertest tests |
| ai-triage | US-AI-01..06 | `functional/` unit + endpoint tests |
| backend-realtime | US-RT-01..06 | `functional/` (US-RT-05 s5.2 real; rest todo) |
| i18n-accessibility | US-I18N-01..04, US-A11Y-01..05 | `frontend/` placeholders |
| cicd-deployment | US-CICD-01..05 | `functional/` workflow-file and Supertest checks (pipeline-run scenarios are todo) |

### Why some scenarios are `test.todo`, not written tests

Jest + Supertest tests the backend over HTTP. Three kinds of scenario cannot be
honestly tested that way, so they are recorded as `test.todo` with the tool that
*will* own them named in the comment:

- **Real-time delivery** (Socket.IO / SSE event arrival, latency, reconnect):
  needs a live server and a realtime client. Owned by a `socket.io-client` /
  `EventSource` integration test; latency verified by the k6 scripts in `load/`.
- **Frontend / i18n / accessibility** (rendering, language switch, keyboard,
  screen reader, contrast): owned by Vitest + React Testing Library and
  Playwright + axe-core, per the charter's frontend stack.
- **A few backend checks that need real infrastructure** (password stored as an
  Argon2id hash in the DB; a PNG decoding back to a link; a PDF's page
  structure): owned by integration tests with a real datastore / image / PDF
  parser.

Writing these as Supertest tests would fake coverage. Marking them `test.todo`
keeps every scenario visible in the inventory without pretending the backend
suite tested a screen reader.

## Non-functional tests (requested by the team lead)

- `nonfunctional/security.test.js` — no username enumeration, tampered-JWT
  rejection, no secret/password leakage, room-from-token (not body), injection
  text stored inert, unauthenticated-access rejection. Each is traced to a
  design decision in the requirements.
- `nonfunctional/reliability.test.js` — idempotent double-submit, single-winner
  concurrent claim, request creation stays under 5s when the AI path runs.
- `load/*.k6.js` — performance targets as k6 scripts with thresholds tied to the
  numeric design decisions: realtime delivery < 2s with 50 clients (D-RT-1),
  dashboard < 2s over 10k requests (D-DASH-4), guest confirmation < 5s
  (US-AI-04). Performance belongs in k6, not Jest — a "performance test" written
  in Supertest against stubs would measure nothing.

## Why failures, not errors

Each stub route exists and returns an empty HTTP 200 (it does not 404 and does
not hang). So a test fails on the *real* mismatch it is checking
(`expected 403, got 200`), which tells you what behaviour is still missing.
Tests that read nested response fields first assert the field's parent exists,
so a missing field fails as an assertion rather than throwing a `TypeError`.

## Current status

Run `npm test`: ~157 failing assertions (red by design), 42 todos (the
integration/frontend/realtime work above), 1 passing — a sanity check that the
forbidden-transition matrix in `US-LC-09` has the right size (it tests the test
data, not the product). As features land, the red count drops.

## For the implementer (Nisa and team)

The test files are the spec in executable form. To make a group go green:
replace the matching stub in `src/` with the real logic. The app factory
contract — `supertest(createApp())` returning an Express-compatible app — is
what the tests depend on, so when the real NestJS app is ready, expose it behind
`createApp()` (or mount its HTTP adapter there) and **no test file needs to
change**. The route surface the tests expect is listed in `src/app.js`.
