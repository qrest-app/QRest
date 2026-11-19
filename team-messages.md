# Team messages

Newest round on top. Copy each block to the person.

---

## Round 2026-11-20 (2): PR #9 merged, field names in the tests

### Abed

```
Hi Abed, PR #9 is approved and merged into feat/skeleton (dfed764). Nisanur's PR #13 (backend core, admin, dashboard, real-time) is merged too (5389a34): CI 106 passed, 53 failed, all on the list. Nothing blocks you any more.

Next, in this order:
1. Rebase #10 on feat/skeleton now (#9 and #13 are in). In the same PR: delete apps/api/src/auth/roles.decorator.ts, import Roles from ../auth/decorators and use UserRole.MANAGER / UserRole.ADMIN from @qrest/shared. Add GEMINI_MODEL to the env example. Remove the triage tests that now pass from ci/expected-failures.json.
2. Test field names (decision: request bodies use the schema field names, so the tests change, not the API). Please do this in a small separate PR (for example feat/test-field-names -> feat/skeleton), so #10 stays about triage:
   - US-LC-08 lines 31, 43, 57, 68: { rating: n } -> { score: n } (Rating.score in schema.prisma). Response assertions on `rating` stay as they are.
   - US-LC-09 line 88: POST /requests/:id/transition sends { to } -> { status: to }.
   - Room numbers are strings: US-QR-01:33, US-QR-03:34, US-QR-04:32 expect { room: '101' }, and US-AI-05:32 room: '101'.
   Nisanur's API already reads score and status. Run the suite and remove the tests that now pass from ci/expected-failures.json in the same PR.
3. gemini-3.8-flash: I cannot check it without the key. Whoever has GEMINI_API_KEY runs
     curl -s -H "x-goog-api-key: $GEMINI_API_KEY" https://generativelanguage.googleapis.com/v1beta/models | grep -o '"name": "models/gemini[^"]*"'
   If the name is not in the list, set the default to one that is and say so in the PR.
```

---

## Round 2026-11-20: Nisanur, what comes next

### Nisanur

```
Hi Nisanur, I checked feat/backend-core. What is there is good: auth, QR access, storage, guest create, the request lifecycle and the SLA check, 38 tests green, and the test secrets are already in ci.yml. No commits since 18.11 00:49, so here is the order from now on. Azra's and Nehir's screens are merged into feat/skeleton; their step 4 and Abed's PR #10 wait for your backend, so the first step is to get the finished part merged.

1. Bring your branch up to date. feat/skeleton now conflicts with yours in pnpm-lock.yaml only (Azra's packages and yours). Merge or rebase origin/feat/skeleton, run pnpm install to regenerate the lock file, then run the tests and the checker:
     pnpm test --json --outputFile=jest-results.json
     node ci/check-expected-failures.js jest-results.json
2. Open a PR feat/backend-core -> feat/skeleton for the finished part. CI only runs on pull requests, so this is the only way to get a CI result. Once it is green it is merged, and Abed can delete his roles.decorator.ts and import Roles from your auth/decorators.ts.
3. Admin routes (still 501): rooms (create, deactivate), categories (create, edit, deactivate), staff accounts (create, edit, deactivate, set password), QR codes (one PNG per room, one PDF for many rooms). Deactivate, never delete (D-ADMIN-1). The QR link is PUBLIC_GUEST_BASE_URL + /g/ + token (D-ADMIN-4). The QR and PDF libraries are new packages: pin exact versions at least two weeks old and list them in the PR.
4. The additions approved for Azra's screens (PR #11):
   - GET /admin/rooms, GET /admin/staff, GET /admin/categories (inactive ones included, both names), GET /departments. Add them to components.md.
   - assignedAt on requests = time of the last assignment, computed from RequestHistory (no schema change).
5. Dashboard (still 501): GET /dashboard/metrics and GET /dashboard/staff. "no data" instead of 0 for an empty average. The response carries the category names itself (inactive categories too). Each staff row gets id and departmentId, plus openNow and ratingCount.
   Bodies everywhere use ids and the schema field names: nameTR, nameEN, slaTargetMinutes, departmentId, categoryId, staffId, roomNumber as a string, uppercase roles. Azra's screens already send these.
6. Steps 3 to 5 can go in one PR or one PR each, whichever you prefer. Each turns tests green: remove them from ci/expected-failures.json in the same PR (node ci/check-expected-failures.js jest-results.json --write).
7. After that, step 3 of the plan: real-time (WBS 5.4). Socket.IO /staff with the token at the handshake, the guest SSE stream (GET /g/:qrToken/stream, still 501), the SLA alerts, and the publish methods that are no-ops today.
```

---

## Round 2026-11-18 (2): PR #11 decisions

### Nisanur

```
Hi Nisanur, Azra's screens (PR #11) need a few backend additions. Güney approved them; please add them to components.md and build them in your branch:
- New read routes (ADMIN): GET /admin/rooms, GET /admin/staff, GET /admin/categories (inactive ones included, both names), and GET /departments.
- Requests: return assignedAt = time of the last assignment, computed from RequestHistory. No schema change.
- Dashboard: the response carries the category names itself, so an inactive category still has its name. Each row of GET /dashboard/staff gets id and departmentId, plus openNow and ratingCount where you can.
- Bodies use ids and schema field names (nameTR, nameEN, slaTargetMinutes, departmentId, categoryId, staffId, roomNumber as a string, uppercase roles). Abed is updating the remaining tests to these names (PR #9 comment).
```

### Azra

```
Hi Azra, I reviewed PR #11 on GitHub; the decisions on your open points are in the review. Ignore my earlier "rename categoryKey" request, it was wrong. Main change: request bodies use ids and schema field names (categoryId, departmentId, nameTR, nameEN, slaTargetMinutes, roomNumber). The missing list routes are approved and Nisanur builds them.
```

### Abed

```
Hi Abed, one more comment on PR #9: several tests still send the category name (category: 'housekeeping') or the department key (department:). The backend accepts only categoryId and the schema field names, so these tests will fail with 400 after the backend merge. The list of lines is in the comment.
```

---

## Round 2026-11-18: review of step 2 branches

### Abed

```
Hi Abed, I reviewed #9 and #10 on GitHub and requested changes. Details are in the comments:
- #9: add a guard to resetDatabase() so it refuses a non-local DATABASE_URL or NODE_ENV=production.
- #10: send the API key in the x-goog-api-key header, not in ?key=. Delete roles.decorator.ts and use Roles from Nisanur's auth/decorators.ts once her branch is merged into feat/skeleton. Rebase #10 on #9.
- The red secret-scan check was a CI permission bug on my side. It is fixed and will go green on your next push.
```

### Azra

```
Hi Azra, I checked feat/staff-screens. It looks good, and your packages are approved (react-router, react-query, tailwind, socket.io-client).
- Open a PR into feat/skeleton. I will give feedback there.
- (Withdrawn in round 2: categoryKey is only an internal name; api.ts already reads `category` from the API.)
```

### Nehir

```
Hi Nehir, addition to my last message: Azra set up the shared router and Tailwind in apps/web. Rebase your branch on origin/feat/staff-screens and add your /g/:qrToken route next to staffRoutes in App.tsx; do not replace App.tsx. Your locale keys go into the same en.json/tr.json. The other fixes still apply. Open a PR into feat/skeleton when done so I can give feedback there.
```

### Nisanur

No message needed. Her branch is clean (38 pass, 121 expected failures); a PR is not required.

---

## Round 2026-11-16: step 2 task messages

### Nisanur — backend core (WBS 5.3)

```
Nisanur, step 2 of the code phase is yours: the backend core (WBS 5.3). Give this whole message to your agent.

# Context
QRest is a pnpm monorepo. The skeleton and the database are merged on branch feat/skeleton:
- apps/api: NestJS 11, Prisma 6, Express 5. Every module, controller and service of docs/design/arch/components.md already exists as an empty shell. Every designed route already exists and answers HTTP 501 ("Not implemented yet (WBS 5.3)").
- apps/api/prisma/schema.prisma: Zeynep's schema, first migration and seed (departments housekeeping/technical/roomService, users admin1, mgr1, hkA, hkB, techA, categories, rooms 101 and 102).
- packages/shared: enums, real-time event names, NO_DATA, REQUEST_ID_HEADER.
- src/app.js: createApp() for the tests; it returns the Nest app from apps/api. Do not change its export.
- Already built (WBS 5.1, do not rebuild): GET /health, the JSON request log with X-Request-Id, the production settings check (apps/api/src/config.ts).

# Setup
  git fetch && git checkout -b feat/backend-core origin/feat/skeleton
  pnpm install
  createdb qrest_dev   (any local PostgreSQL)
  export DATABASE_URL=postgresql://localhost:5432/qrest_dev
  pnpm --filter @qrest/api prisma migrate deploy
  pnpm --filter @qrest/api db:seed
  pnpm test           (builds apps/api, then runs every test)

# Your scope
Fill the shells of these modules in apps/api/src/ (names, routes and roles are fixed in components.md sections 2, 2.1 and 2.2; method names in docs/design/class/backend-services.puml):
1. AuthModule: AuthController, AuthService, PasswordService (Argon2id, the argon2 package is already installed), JwtAuthGuard, RolesGuard, @Public() and @Roles() decorators. Register both guards globally in AppModule (APP_GUARD). Access token 15 min, refresh token 7 days, refresh token stored as a SHA-256 hash, no rotation, unknown username still runs a verify (components.md 5.3). Add @Public() to HealthController.
2. QrAccessModule: QrTokenService (HMAC sign and verify, same format as makeValidToken in tests/support/helpers.js), QrTokenGuard (401, room must be active), GET /g/:qrToken/resolve.
3. RequestsModule: GuestRequestsController, StaffRequestsController, RequestsService, RequestLifecycleService, SlaService. Read components.md 5.1 to 5.3 before writing them; the rules that matter most:
   - create: one INSERT ... ON CONFLICT (roomId, idempotencyKey) DO NOTHING RETURNING decides whether the request is new (201) or a repeat (200 with the existing request). The photo is stored before the insert; if R2 fails, 503 and nothing is saved.
   - After creation only RequestLifecycleService changes status, assignee, category, priority and their timestamps, and it writes RequestHistory in the same transaction with the same clock value. Pass createdAt from the server clock explicitly; the database default is only a fallback.
   - The transition table (backend-request-lifecycle.md): 409 for a forbidden change, 403 for the wrong department or owner.
   - SlaService.isBreached is the only breach rule (components.md 5.2), checkBreaches runs every 30 s.
4. DashboardModule and AdminModule (backend only; Azra builds the screens): metrics in SQL from RequestHistory, "no data" instead of 0 for an empty average; rooms, staff accounts, categories, QR codes. Deactivate, never delete.
5. StorageModule: StorageService.putPhoto / getPhoto on a private R2 bucket (S3 API). Read the keys from environment variables. For tests and local work, a local implementation behind the same two methods is fine; say so in the PR.
6. RealtimeService: the real-time layer is your step 3. For now give it the three publish methods as no-ops, so RequestsService and RequestLifecycleService can already call them at the right places.

# Decisions you must follow (made by Güney)
- A guest sends the category as categoryId (the UUID), not as a name. The tests still send `category: 'housekeeping'`; Abed changes the tests to send the seeded category's id. Do not accept names.
- Response bodies: where the design does not fix a field, follow what the tests assert (for example US-LC-02 expects `assignee` with the username). If a test contradicts components.md, stop and ask Güney; do not pick one yourself.
- API errors return an error code (D-I18N-3) so the web app can show a sentence in TR or EN. Put the codes in packages/shared, so Nehir and Azra import the same names.

# Packages
Already installed: argon2, @prisma/client. Add only what components.md section 6 lists for your part: @nestjs/jwt, an S3 client for R2 (@aws-sdk/client-s3), a QR code library and a PDF library for US-ADMIN-04. Pin exact versions (no ^), at least two weeks old. List every new package in the PR description.

# Tests
Your target tests: tests/functional/US-AUTH-*, US-QR-*, US-LC-*, US-FORM-*, US-DASH-*, US-ADMIN-*, and tests/nonfunctional/security.test.js and reliability.test.js. They are the acceptance criteria; do not edit them (Abed owns them).
- The tests need QR_SECRET to equal TEST_QR_SECRET in tests/support/helpers.js, and a JWT_SECRET. Add both as test-only values to the `env:` of the test job in .github/workflows/ci.yml.
- Abed is changing the fixtures in parallel (seeded requests with real UUIDs instead of 'req-hk-created', category ids instead of names). Agree with him early on the fixture names you need.
- CI (on your PR into feat/skeleton) fails if a test fails that is not on ci/expected-failures.json, or if a listed test now passes. Every test you turn green: remove it from the list in the same PR:
    pnpm test --json --outputFile=jest-results.json
    node ci/check-expected-failures.js jest-results.json --write
  then review the diff of ci/expected-failures.json.

# Done when
- PR feat/backend-core -> feat/skeleton, CI green (tests, secret scan, Semgrep).
- The PR description lists: which tests turned green, new packages, any place where you followed a test instead of the design.
- Reviewer: Güney.

# Do not
- Rename anything from components.md or backend-services.puml. If a name has to change, ask Güney first; the diagrams are updated in the same PR.
- Touch apps/web, src/triage.js or apps/api/src/triage (Abed), or the tests.
```

---

### Nehir — guest app (WBS 5.5)

```
Nehir, step 2 of the code phase is yours: the guest app (WBS 5.5). Give this whole message to your agent.

# Context
QRest is a pnpm monorepo on branch feat/skeleton:
- apps/web: React 18 + TypeScript + Vite 6. Today it is one placeholder page (src/App.tsx). Azra builds the staff, manager and admin screens in the same app at the same time, so keep the guest part in its own folder: apps/web/src/guest/.
- packages/shared: types shared with the API (RequestStatus, RequestPriority, RealtimeEvent names, NO_DATA). Import from '@qrest/shared'; never redefine these values.
- The backend is being written now by Nisanur (step 2). Until it is ready you work against mocks; in step 4 you switch to the real API.

# Setup
  git fetch && git checkout -b feat/guest-app origin/feat/skeleton
  pnpm install
  pnpm --filter @qrest/web dev

# What to build (the guest never logs in; everything starts at /g/:qrToken)
Read first: docs/design/arch/components.md (sections 1, 3, 4), the sequence diagrams docs/design/sequence/open-guest-interface.puml, create-request.puml, follow-request-status.puml, the behavioral models in docs/analysis/behavior/ with the same names plus cancel-request, rate-request and choose-language, the requirements docs/requirements/request-form.md, backend-qr-access.md, backend-realtime.md (guest part), i18n-accessibility.md, and the mockups docs/analysis/mockups/01 to 04.

1. QR landing (/g/:qrToken, mockup 01): GET /g/:qrToken/resolve gives the room number. Invalid or inactive token: a clear "this room link is invalid" page, nothing else.
2. Request form (mockup 02): categories from GET /categories (active only, in the chosen language); description 1 to 500 characters; optional photo JPEG, PNG or WebP up to 5 MB. Send POST /g/:qrToken/requests with categoryId (the UUID, not the name), description, clientRequestId and the photo. clientRequestId is a random id made once per form and reused if the guest taps submit again or retries (US-FORM-04). 201 and 200 both open the status view of the returned request. 400: show the field errors and keep what the guest typed. 503: say it could not be sent and keep the form.
3. Live status (mockup 03): GET /g/:qrToken/requests/:id, then the SSE stream GET /g/:qrToken/stream (EventSource). The stream sends request.updated { id, status } for every request of the room; update only the one shown. Cancel button (POST .../cancel) only while the request has not been started.
4. My requests: GET /g/:qrToken/requests (the room's requests; finished ones disappear after 24 hours on the server side).
5. Rating (mockup 04): after DONE, POST .../rate with score 1 to 5 and an optional comment.
6. Turkish and English: one message catalogue per language with the same keys (US-I18N-02 checks key parity); a language switch on every page; the API returns error codes, the app turns them into sentences.
7. Accessibility (WCAG 2.1 AA, i18n-accessibility.md): every control has a text label, contrast at least 4.5:1, status shown as text and not only as colour, usable by keyboard.

# How to mock
Put every API call in one module (for example apps/web/src/guest/api.ts) with one function per route. Give it a mock implementation that returns the shapes of components.md section 4 and the test assertions in tests/functional/US-FORM-*, US-QR-*, US-LC-06, US-LC-08, US-RT-04, and switch between mock and real with one environment variable (VITE_USE_MOCKS). The API address comes from VITE_API_URL (fixed at build time). In step 4 you only flip the variable and fix what differs.

# Packages
components.md lists the planned frontend stack: Tailwind CSS, TanStack Query, EventSource (built into the browser). A router is not listed; choose one if you need it. Agree with Azra on the router and the styling before installing, because you share one app. Pin exact versions (no ^), at least two weeks old, and list every new package in the PR description.

# Done when
- PR feat/guest-app -> feat/skeleton, CI green (pnpm -r build must pass; the web app has no unit tests in CI yet).
- Screenshots of the four screens in TR and EN in the PR description.
- Reviewer: Güney.

# Do not
- Touch apps/api, the tests or Azra's folders.
- Send a category name instead of categoryId, or keep the room number anywhere except what /resolve returns (the room comes only from the token, D-QR-1).
```

---

### Azra — staff, manager and admin screens (WBS 5.6)

```
Azra, step 2 of the code phase is yours: the staff, manager and admin screens (WBS 5.6). The backend of the dashboard and the admin routes is Nisanur's; you build the screens. Give this whole message to your agent.

# Context
QRest is a pnpm monorepo on branch feat/skeleton:
- apps/web: React 18 + TypeScript + Vite 6, today one placeholder page (src/App.tsx). Nehir builds the guest interface in the same app at the same time, so keep your part in its own folder: apps/web/src/staff/ (login, queue, dashboard, admin).
- packages/shared: types shared with the API (RequestStatus, RequestPriority, UserRole, RealtimeEvent names, STAFF_NAMESPACE, NO_DATA). Import from '@qrest/shared'; never redefine these values.
- The backend is being written now by Nisanur (step 2). Until it is ready you work against mocks; in step 4 you switch to the real API and Socket.IO.

# Setup
  git fetch && git checkout -b feat/staff-screens origin/feat/skeleton
  pnpm install
  pnpm --filter @qrest/web dev

# What to build
Read first: docs/design/arch/components.md (sections 1, 2.2 "Who may call each route", 3, 4), the sequence diagrams log-in-and-out, see-request-queue, claim-or-release-request, see-dashboard, receive-sla-alerts in docs/design/sequence/, the behavioral models in docs/analysis/behavior/ (see-request-queue, claim-or-release-request, start-and-complete-request, change-priority, correct-category, reassign-request, cancel-open-request, see-dashboard, receive-sla-alerts, manage-categories, manage-staff-accounts, print-qr-codes), the requirements docs/requirements/backend-auth.md, backend-request-lifecycle.md, manager-dashboard.md, hotel-administration.md, i18n-accessibility.md, and the mockups docs/analysis/mockups/05 to 11.

1. Login (mockup 10): POST /auth/login gives an access token (15 min) and a refresh token (7 days). Refresh with POST /auth/refresh before the access token expires; log out with POST /auth/logout. Each role lands on its own screen: STAFF the queue, MANAGER the dashboard, ADMIN the admin screens.
2. Staff queue (mockup 05): GET /staff/requests (open requests of the own department, HIGH first, then oldest first). Claim, release, start, complete (POST /requests/:id/claim, /release, /start, /complete). A 409 means someone else was faster: refresh and say so. Priority change (PATCH /requests/:id/priority). Request details GET /requests/:id with the SLA breach flag; the photo through GET /requests/:id/photo.
3. Live updates: Socket.IO namespace /staff with the access token at the handshake; events request.created, request.updated, sla.breached (names from packages/shared). Events only announce a change: on reconnect, fetch GET /staff/requests again (US-RT-03).
4. Manager dashboard (mockup 06): GET /dashboard/metrics and GET /dashboard/staff with filters; an average with nothing to measure comes as "no data" and is shown as a sentence in the chosen language, never as 0. SLA alerts live from sla.breached. Correct the category (PATCH /requests/:id/category, only while CREATED), reassign (POST /requests/:id/reassign with staffId), cancel any open request.
5. Admin screens (mockups 07, 08, 09, 11): rooms (create, deactivate), categories (create, edit, deactivate, TR and EN names, SLA minutes), staff accounts (create, edit, deactivate, set password), QR codes (one PNG per room, one PDF for many rooms). Deactivate, never delete (D-ADMIN-1).
6. Turkish and English with one message catalogue per language and the same keys; the API returns error codes, the app turns them into sentences. Accessibility WCAG 2.1 AA: text labels, contrast 4.5:1, status and priority as text, keyboard use (US-A11Y-03 and 04 cover the queue).

# How to mock
Put every API call in one module (for example apps/web/src/staff/api.ts), one function per route, with a mock implementation that returns the shapes of components.md section 4 and of the test assertions in tests/functional/US-LC-*, US-DASH-*, US-ADMIN-*, US-AUTH-*. Mock the Socket.IO events with a small fake emitter behind the same interface. Switch mock and real with one environment variable (VITE_USE_MOCKS); the API address comes from VITE_API_URL.

# Packages
components.md lists: Tailwind CSS, TanStack Query, Socket.IO client. A router and a chart library are not listed; choose them if you need them. Agree with Nehir on the router and the styling before installing, because you share one app. Pin exact versions (no ^), at least two weeks old, and list every new package in the PR description.

# Done when
- PR feat/staff-screens -> feat/skeleton, CI green (pnpm -r build must pass).
- Screenshots of the queue, the dashboard and each admin screen in TR and EN in the PR description.
- Reviewer: Güney.

# Do not
- Touch apps/api, the tests or Nehir's folder.
- Hide a forbidden action only in the interface and rely on that: the API checks roles and ownership itself (403); the interface just does not offer what the role cannot do.
```

---

### Abed — AI triage (WBS 5.7) and the test fixtures

```
Abed, step 2 of the code phase is yours: the AI triage (WBS 5.7), plus a change to your test fixtures that the backend needs. Give this whole message to your agent.

# Context
QRest is now a pnpm monorepo on branch feat/skeleton (skeleton and database merged):
- apps/api: NestJS 11 + Prisma 6. Every module of docs/design/arch/components.md exists as an empty shell; every designed route answers HTTP 501 until it is built.
- src/app.js now returns the real Nest app from apps/api (built to apps/api/dist by the "pretest" script). Your tests did not change; a route that is not built answers 501 instead of an empty 200.
- apps/api/prisma: schema, migration and seed (Zeynep). The seed has the accounts of tests/support/helpers.js, departments, the categories housekeeping / technical / roomService (nameEN) and rooms 101 and 102.
- CI (.github/workflows/ci.yml) builds, migrates, seeds and runs the tests on every PR into feat/skeleton or main. It uses ci/expected-failures.json (D-CICD-1): it fails on a failure that is not listed, or on a listed test that passes. Static analysis is Semgrep, not CodeQL: the CodeQL terms do not allow private repositories without GitHub Advanced Security (README, "Static analysis").

# Setup (changed)
npm install no longer works; the repo uses pnpm:
  git fetch && git checkout -b feat/triage origin/feat/skeleton
  pnpm install
  export DATABASE_URL=postgresql://localhost:5432/qrest_dev   (any local PostgreSQL)
  pnpm --filter @qrest/api prisma migrate deploy && pnpm --filter @qrest/api db:seed
  pnpm test
Please update "How to run" in tests/README.md to these commands.

# Part 1: the triage module (apps/api/src/triage/)
Names from components.md section 2 and docs/design/class/backend-services.puml; flow in docs/design/sequence/suggest-triage.puml; rules in docs/requirements/ai-triage.md; provider decision in docs/design/REPORT.md section 6.1.
1. LlmClient: classify(description, categories) and parseModelAnswer(raw, categories). Gemini over its HTTPS JSON API with structured output; a 3-second limit (D-AI-3); it sends only the description and the category names, never the room, a photo or an identifier (US-AI-05). The API key and the model name come from environment variables; nothing in the repository.
2. TriageService: suggest(description, categoryId, categories), suggestForText(description), classifyByRules(description, categories), suggestAssignee(departmentId), evaluate(). When the AI fails, times out or answers something unusable, the keyword rules take over (triageSource RULES, or NONE when nothing matches). It never assigns (D-3).
3. TriageController: POST /triage/suggest and GET /triage/eval. Replace the 501 bodies. Add @Roles('MANAGER', 'ADMIN'); the guard itself comes from Nisanur's auth work.
4. RequestsService.create (Nisanur) calls TriageService.suggest during creation. Define the Suggestion type first (in the triage module) and push it early, so Nisanur can import it.
5. Keep the decisions in pure functions without database access, for example pickAssignee(staff) for "least busy active staff member". TriageService.suggestAssignee(departmentId) reads the staff through Prisma and calls the same function.

Your unit tests (US-AI-01, 03, 04, 05) call src/triage.js. Keep its function signatures and do not change those tests: turn src/triage.js into an adapter that calls the real pure functions in apps/api/dist (the same way src/app.js now calls the Nest app). Note: the tests call suggest() synchronously, so through the adapter they can only check the keyword-rules path, not the Gemini call; whether to add an async test for the Gemini path is your decision.

# Part 2: fixtures the backend tests need (do this first, Nisanur depends on it)
Two decisions by Güney make some tests disagree with the design; the design wins and the tests change:
1. Category: a guest sends categoryId (the UUID), not the name. Tests that send `category: 'housekeeping'` must send the seeded category's id. Add a helper to tests/support/helpers.js (for example categoryId('housekeeping') that reads the seeded id) and use it.
2. Request ids are UUIDs. Fixed ids like 'req-hk-created' (US-LC-02 and others) cannot exist. Add fixtures that create the requests a test needs (through the API or Prisma) and return their ids.
Also decide how tests stay independent on one shared database (for example: Jest --runInBand, and a reset plus seed in globalSetup or per file). If this changes the test command, change it in the root package.json; CI calls pnpm test.

Change only the fixtures and the inputs; keep every assertion as it is. If an assertion itself contradicts the design, list it in the PR and ask Güney.

# Packages
For Gemini, either plain fetch (built into Node 22, no package) or Google's SDK; fetch keeps the dependency list shorter. Pin exact versions (no ^), at least two weeks old, and list every new package in the PR description.

# Done when
- PR feat/triage -> feat/skeleton (fixtures may be a separate, earlier PR feat/test-fixtures -> feat/skeleton, so Nisanur can use them sooner).
- CI green; the tests you turned green are removed from ci/expected-failures.json in the same PR:
    pnpm test --json --outputFile=jest-results.json
    node ci/check-expected-failures.js jest-results.json --write
- The PR lists every changed test input and why.
- Reviewer: Güney.

# Step 5 (later, for the Software Testing Report)
When steps 3 and 4 are done: coverage, Playwright with axe-core, k6 against staging, SonarQube. Nothing to do for it now.
```
