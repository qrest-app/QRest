# Software Design Report

| | |
|---|---|
| Course | CMPE 331 Software Engineering Concepts, Fall 2026-2027 |
| Project | QRest |
| Team | Güney Tepeli, Nisanur Kaptan, Nehir Artut, Azra Bilgili, Zeynep Nil Aksoylu, Abed Bikbachi |
| Repository | https://github.com/Guney-Tepeli/QRest |
| Branch | `design_work` |
| Date | 15.11.2026 |

This report gathers the artifacts of the Software Design phase: the architecture, the class diagrams, the sequence diagrams and the design decisions for the non-functional requirements. It builds on the [Requirement Specification Report](../requirements/REPORT.md) and the [Requirement Analysis Report](../analysis/REPORT.md).

**State of the code.** The implementation has not started yet. The diagrams describe the planned implementation with the stack of the charter (section 4). They fix the names of the components, modules and classes, so the code follows them; when the code changes the design, the diagram is updated in the same pull request.

## 1. Introduction

### What this deliverable contains

| Artifact | Location | Prepared by |
|---|---|---|
| Component and module names | [`arch/components.md`](arch/README.md) | Nisanur Kaptan |
| Architecture (component) diagram | [`arch/architecture.puml`](arch/README.md) | Nisanur Kaptan |
| Deployment diagram | [`arch/deployment.puml`](arch/deployment.puml) | Güney Tepeli |
| Class diagram: entities and data access | [`class/entities.puml`](class/README.md) | Zeynep Nil Aksoylu |
| Class diagram: backend modules | [`class/backend-services.puml`](class/README.md) | Nisanur Kaptan |
| Sequence diagrams (9) | [`sequence/`](sequence/README.md) | Nisanur Kaptan, Nehir Artut, Azra Bilgili, Abed Bikbachi |
| Non-functional design decisions | Section 5 of this report | Güney Tepeli, Abed Bikbachi |
| This report | `docs/design/REPORT.md` | Güney Tepeli |

## 2. Architecture

### 2.1 Components and interfaces

The component diagram shows the parts of QRest and the interfaces between them. The names are fixed in [`arch/components.md`](arch/components.md) (section 1 for components, section 2 for the NestJS modules and their classes, section 3 for the interfaces); every other diagram uses exactly these names. Source: [`arch/architecture.puml`](arch/architecture.puml).

![Component diagram](arch/architecture.png)

* **Three interfaces into one API.** REST over HTTPS for every action, Socket.IO (namespace `/staff`) for the staff screens and the manager dashboard, and Server-Sent Events (`/g/:qrToken/stream`) for the guest status view. Events only announce a change; every change goes through REST (D-RT-4), so a client that misses an event loses nothing.
* **Eleven backend modules.** Each module is one folder in `apps/api/src/`. `RequestsModule` holds the request lifecycle; `TriageModule`, `StorageModule` and `RealtimeModule` are used by it and own no request rule of their own. `PrismaModule` is the only data access layer (components.md, section 2).
* **Guards in front of the routes.** `JwtAuthGuard` and `RolesGuard` run before every staff, manager and admin route; `QrTokenGuard` runs before every guest route and turns the room token into a `Room`. Which role may call which route is listed in components.md, section 2.2.
* **One write path for a request.** After creation, only `RequestLifecycleService` changes the lifecycle fields of a `Request`, and only it writes `RequestHistory`, in one transaction and with one clock (components.md, section 5.1). This is what keeps the dashboard metrics and the request columns equal.
* **Shared package.** `packages/shared` holds the types, enums, error codes and event names that the web app and the API both import at build time, so the two sides cannot disagree on a name.

### 2.2 Deployment

The deployment diagram shows where each part runs and how a change reaches it. Source: [`arch/deployment.puml`](arch/deployment.puml).

![Deployment diagram](arch/deployment.png)

* **Two front ends, one static site.** The guest interface and the staff, manager and admin screens are one React single-page application (`apps/web`) served as static files by a Render static site (Cloudflare Pages until 2026-11-25, decision 11). The browser downloads it and the application in the browser calls the API; the guest part opens at `/g/:qrToken`, the rest after login. The API address is fixed when the site is built, so the production site always calls the production API and the preview site the staging API.
* **One backend.** The NestJS application (`apps/api`) runs as one Docker container on Render (Fly.io until 2026-11-23, decision 9) and serves three interfaces: REST for every action, Socket.IO for the staff screens and Server-Sent Events for the guest status view (backend-realtime.md, section 1).
* **Data.** PostgreSQL on Neon through Prisma; photos in a private Tigris bucket (S3-compatible; Cloudflare R2 until 2026-11-23, decision 10); the AI provider (Groq, section 6.1) is called over HTTPS with a 3-second limit (D-AI-3).
* **Two environments.** Staging and production have the same image and share no database, photo bucket or secret (US-CICD-05). A merge to `main` deploys the staging API and the preview site; a version tag deploys the production API and the production site (D-CICD-2).
* **Order of a deployment.** The pipeline runs `prisma migrate deploy` against the environment's database, starts the Render deploy of the tested commit through the Render API, waits until Render reports it live and calls `/health` (`ci/deploy-render.sh`). The migration comes first because `/health` checks the database, and the new indexes (section 5.3) must exist before the new code runs; it runs in the pipeline because Render's free plan has no pre-deploy command. A deployment counts only after `/health` answers `ok` (D-CICD-3); otherwise the pipeline fails. Render's zero-downtime deploys are a paid-plan feature, so on the free plan the switch may leave a short gap, and whether a version that fails to start leaves the old one serving is checked on the first real deployment.
* **Secrets at run time.** The keys are set in each Render service's environment, read by the container as environment variables when it starts (US-CICD-05 5.2). GitHub Secrets hold only what the pipeline needs to deploy.
* **Redis is prepared, not active.** One backend instance needs no shared pub/sub; the Socket.IO Redis adapter is used only if the backend is scaled out (charter, Out-of-Scope).

## 3. Class diagrams

Two class diagrams describe the backend. The first shows the data, the second the code that works on it. Entities appear in the second diagram only as parameter and return types.

### 3.1 Entities and data access

Source: [`class/entities.puml`](class/entities.puml) (Zeynep). The entities and fields are those of the ER diagram of the analysis report; this diagram adds the enums, the indexes and the data access layer.

![Entities and data access class diagram](class/entities.png)

* **`Request` is the centre.** It belongs to a `Room` and a `Category`, may have an assigned `User`, one `Rating` and many `RequestHistory` records. The suggestion fields (`suggestedCategoryId`, `suggestedPriority`, `suggestedStaffId`, `triageSource`) are kept apart from the real values, so a suggestion never overwrites a decision (D-3).
* **`RequestHistory` is the source of truth for time.** The timestamp columns on `Request` (`firstAssignedAt`, `startedAt`, `completedAt`, `cancelledAt`) are copies written in the same transaction (components.md, section 5.1). The composite index on `(requestId, newStatus, createdAt)` keeps the dashboard queries within 2 seconds (D-DASH-4).
* **Only `PrismaService`.** There are no repository classes: services inject `PrismaService` and use Prisma directly. Prisma already gives typed queries, so a repository layer would only repeat its methods.

### 3.2 Backend modules

Source: [`class/backend-services.puml`](class/backend-services.puml) (Nisanur). Controllers, services, guards and gateways of the API, and which class uses which (components.md, section 2.1).

![Backend modules class diagram](class/backend-services.png)

* **Controllers stay thin.** A controller reads the caller (`AuthUser` from `JwtAuthGuard` or `Room` from `QrTokenGuard`) and calls one service method; every rule is in a service.
* **`RealtimeService` is the one place that publishes events.** A service passes the whole `Request`; `RealtimeService` chooses the receivers (`department:<id>`, `managers`, the room's SSE stream) and builds the payload for each (components.md, section 4).
* **`SlaService.isBreached` is the one breach rule.** It is used by the request details, by the periodic check that sends `sla.breached` every 30 seconds and by `DashboardService` (components.md, section 5.2).

## 4. Sequence diagrams

The assignment asks for sequence diagrams for at least 30 % of the use cases. QRest has 21 use cases, so at least 7; this report has 9 (43 %). Each one shows the same flow as the behavioral model of its use case, split across the components of section 2.

| Use case | Sequence diagram | Behavioral model | Owner |
|---|---|---|---|
| Log in and log out | `log-in-and-out.puml` | (omitted in analysis: a standard credential check, see the analysis report, section 3.4) | Nisanur |
| Open the guest interface with the room QR code | `open-guest-interface.puml` | `open-guest-interface.puml` | Nehir |
| Create a request | `create-request.puml` | `create-request.puml` | Nehir |
| Follow the request status live | `follow-request-status.puml` | `follow-request-status.puml` | Nehir |
| Claim or release a request | `claim-or-release-request.puml` | `claim-or-release-request.puml` | Azra |
| See the live request queue | `see-request-queue.puml` | `see-request-queue.puml` | Azra |
| See the dashboard | `see-dashboard.puml` | `see-dashboard.puml` | Azra |
| Suggest category, priority and assignee | `suggest-triage.puml` | `suggest-triage.puml` | Abed |
| Receive SLA alerts | `receive-sla-alerts.puml` | `receive-sla-alerts.puml` | Abed |

### 4.1 Log in and log out

Source: [`sequence/log-in-and-out.puml`](sequence/log-in-and-out.puml).

![Log in and log out](sequence/log-in-and-out.png)

### 4.2 Open the guest interface with the room QR code

Source: [`sequence/open-guest-interface.puml`](sequence/open-guest-interface.puml).

![Open the guest interface with the room QR code](sequence/open-guest-interface.png)

### 4.3 Create a request

Source: [`sequence/create-request.puml`](sequence/create-request.puml).

![Create a request](sequence/create-request.png)

### 4.4 Follow the request status live

Source: [`sequence/follow-request-status.puml`](sequence/follow-request-status.puml).

![Follow the request status live](sequence/follow-request-status.png)

### 4.5 Claim or release a request

Source: [`sequence/claim-or-release-request.puml`](sequence/claim-or-release-request.puml).

![Claim or release a request](sequence/claim-or-release-request.png)

### 4.6 See the live request queue

Source: [`sequence/see-request-queue.puml`](sequence/see-request-queue.puml).

![See the live request queue](sequence/see-request-queue.png)

### 4.7 See the dashboard

Source: [`sequence/see-dashboard.puml`](sequence/see-dashboard.puml).

![See the dashboard](sequence/see-dashboard.png)

### 4.8 Suggest category, priority and assignee

Source: [`sequence/suggest-triage.puml`](sequence/suggest-triage.puml).

![Suggest category, priority and assignee](sequence/suggest-triage.png)

### 4.9 Receive SLA alerts

Source: [`sequence/receive-sla-alerts.puml`](sequence/receive-sla-alerts.puml).

![Receive SLA alerts](sequence/receive-sla-alerts.png)

## 5. Design decisions for the non-functional requirements

The non-functional requirements of QRest are stated as design decisions and scenarios in the requirement documents (for example D-RT-1 for delivery time, D-AUTH-1 for token lifetimes). The table for each quality says which design decision meets it, where it lives in the architecture, and which tool enforces or measures it. Tools marked "planned" are set up together with the code.

### 5.1 Security

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Staff, managers and admins log in; roles limit access (US-AUTH-01, US-AUTH-04) | Short-lived JWT access token (15 min) and refresh token (7 days); a guard checks the role on every endpoint (D-AUTH-1) | Auth module, role guard on every controller | Jest and Supertest tests per endpoint (`tests/functional/US-AUTH-*`) |
| Logging out works on a shared device (US-AUTH-03) | Refresh tokens are stored as SHA-256 hashes and revoked on the server (D-AUTH-2). SHA-256, not Argon2id: the token is long and random, and the server must find the row by its hash (components.md, section 5.3) | `RefreshToken.tokenHash`, `RefreshToken.revokedAt` | `US-AUTH-03` test |
| A database leak does not expose passwords (US-AUTH-05) | Passwords stored only as Argon2id hashes; no response contains a password field | Auth module | `US-AUTH-05` test; security test in `tests/nonfunctional/security.test.js` |
| A guest acts only for the own room (US-QR-01, US-QR-02) | Room token signed with HMAC; the room is read only from the token, never from the request body (D-QR-1, D-QR-2) | QR access guard in front of every `/g/:qrToken` route | `US-QR-*` tests |
| The next guest cannot read the previous guest's requests (D-QR-3) | Finished requests are hidden from guests after 24 hours, using the status history | Guest read endpoints | `US-QR-02` scenario 2.3 test |
| Secrets never leave the server (US-QR-04, US-CICD-05) | Keys are environment variables injected from GitHub Secrets and the Render environment; the application refuses to start without them in production | Deployment, application start-up | Secret scan in the pipeline (planned); `US-CICD-05` test |
| Known vulnerabilities are found early | Static analysis on every pull request | GitHub Actions | Semgrep (`p/typescript`, `p/nodejs`; replaces the charter's CodeQL, whose terms do not allow it on a private repository without GitHub Advanced Security); SonarQube and penetration tests in the testing phase |

### 5.2 Privacy

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Only the minimum leaves the hotel (US-AI-05) | The AI provider receives the description and the category names only; no room number, photo or person identifier | Triage module | `US-AI-05` test |
| Photos are private (D-FORM-2) | Photos are stored in a private bucket and served only through an endpoint that checks the staff login or the room token | Object store bucket, photo endpoint | `US-FORM-03` scenario 3.4 test |
| Logs contain no credentials (D-CICD-5) | Structured JSON logs; paths with a QR token are logged as `/g/:qrToken`; passwords and tokens are never logged | Logging middleware | `US-CICD-04` scenario 4.3 test |

### 5.3 Performance

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| A status change reaches connected staff within 2 s, with 50 clients (D-RT-1) | Events are sent only to the Socket.IO room of the request's department and to the managers' room, not to every client; guests get one SSE stream per room | Real-time gateway | k6 script `tests/load/realtime-socketio.k6.js` |
| The dashboard answers within 2 s for 10,000 requests (D-DASH-4) | Metrics are computed in PostgreSQL from `RequestHistory`, with a composite index on `(requestId, newStatus, createdAt)` and indexes on the creation time, category and status of `Request`; only the SLA breach rate uses `SlaService.isBreached` in the API (components.md, sections 2 and 5.1) | Dashboard module, Prisma migrations (`class/entities.puml`) | k6 script `tests/load/dashboard.k6.js` |
| The guest gets a confirmation within 5 s whatever the AI does (US-AI-04, 4.3) | The AI call has a 3-second limit; after it, keyword rules take over (D-AI-3) | Triage module | k6 script `tests/load/request-create.k6.js`; `US-AI-04` test |

### 5.4 Reliability

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Two staff members cannot own the same request (US-LC-02, 2.3) | A claim is a conditional update ("only if the status is still CREATED") in one transaction; the second claim gets HTTP 409 | Requests service | Reliability test in `tests/nonfunctional/reliability.test.js` |
| Tapping submit twice creates one request (US-FORM-04, 4.2) | Each form carries a key (`clientRequestId`) stored with the constraint `UNIQUE (roomId, idempotencyKey)`. One `INSERT ... ON CONFLICT DO NOTHING RETURNING` decides whether the request is new (201) or a repeat (200 with the first request), so two submissions at the same moment need no lock or rollback. The key is unique per room, so one room can never receive another room's request (D-QR-1). A photo is stored before the request, so a request never exists without the photo the guest attached (components.md, section 5.3) | Requests service, `Request.idempotencyKey` | Reliability test; `US-FORM-04` test |
| No request is lost when a staff screen reconnects (US-RT-03) | On reconnect the client fetches the missed requests over REST; events only announce changes, they do not carry rules (D-RT-4) | Real-time gateway, staff screen | `US-RT-03` tests (planned, see analysis report) |
| A request goes through when the AI service is down (US-AI-04) | Keyword rules as a fallback; the request is created with source `RULES` or `NONE` | Triage module | `US-AI-04` tests |
| An unhealthy version does not replace a healthy one (D-CICD-3) | A deployment counts only after `GET /health` answers `ok` | Pipeline, Render health check | `US-CICD-02`, `US-CICD-03` tests |

### 5.5 Availability and deployment

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Every merge is tested and deployed (charter) | A pull request runs the tests; a merge to `main` deploys staging; a version tag deploys production (D-CICD-2) | Pipeline | GitHub Actions, Docker, Render |
| Tests that fail by design do not block, regressions do (D-CICD-1) | The pipeline keeps a committed list of expected failures; a listed test that passes must be removed from it | Pipeline | GitHub Actions (planned) |
| Always-free services (charter, D-CICD-6) | One backend instance per environment; no step needs a paid feature | Deployment | Free tiers of Render, Neon, Tigris, Groq, Upstash |

### 5.6 Usability and accessibility

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| WCAG 2.1 level AA (D-A11Y-1) | Text labels on every button, contrast of at least 4.5 to 1, status and priority shown as text, not only as colour | All screens | axe-core in Playwright end-to-end tests (`US-A11Y-05`); manual screen reader checks before a release (D-A11Y-2) |
| Turkish and English (US-I18N-01, US-I18N-02) | One message catalogue per language with the same keys; the API returns error codes and the interface turns them into sentences (D-I18N-3) | Web application | Key-parity test (`US-I18N-02`, scenario 2.1) |

### 5.7 Maintainability and observability

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| One source of truth for shared types | pnpm monorepo: `apps/api`, `apps/web` and `packages/shared` for types used by both | Repository | pnpm workspaces, TypeScript |
| Every requirement is traceable to a test | Test files are named after the user story they check | `tests/` | Jest; pull request reviews |
| A problem can be found from the logs (US-CICD-04) | One JSON log line per request, with a request id returned in `X-Request-Id` | Logging middleware | `US-CICD-04` tests |
| The system says whether it works (US-CICD-03) | `GET /health` with status, version and database check | Health endpoint | `US-CICD-03` tests; Render health check |

### 5.8 Testing-phase tools (Abed)

These tools are added when the testing phase starts; they run in the pipeline next to the tests that already exist.

| Area | Tool | What it checks |
|---|---|---|
| Unit and integration | Jest + Supertest | one test file per user story (`tests/functional/`) |
| Coverage gate | Jest coverage (c8) | a minimum line and branch coverage on each pull request |
| Load and latency | k6 | D-RT-1 (2 s, 50 clients), D-DASH-4 (2 s, 10k), US-AI-04 (5 s) in `tests/load/` |
| End-to-end and accessibility | Playwright + axe-core | guest and staff flows; WCAG AA (US-A11Y-05) |
| Static code quality | SonarQube | code smells, duplication, coverage and security hotspots, as a pull-request gate |
| Static security (SAST) | Semgrep (replaces the charter's CodeQL, see 5.1) | known vulnerability patterns on every pull request |
| Dependency vulnerabilities | npm audit + Dependabot | known-vulnerable packages |
| Secret scanning | gitleaks | keys or tokens committed by mistake (the "secret scan (planned)" of 5.1) |
| Dynamic security (DAST) | OWASP ZAP against staging | injection, auth and header checks on the running app |
| Manual penetration test | a manual pass before a release | auth bypass, room-token forgery (US-QR), role escalation (US-AUTH-04) |

Everything except the manual penetration test runs in GitHub Actions. The expected-failures list (D-CICD-1) keeps the fail-by-design tests from blocking while still catching regressions.

## 6. Open items

| # | Item | Plan |
|---|---|---|
| 1 | The code does not exist yet; the diagrams describe the planned implementation. | Repository skeleton and pipeline are the next step; the code follows the names in `arch/components.md`. |
| 2 | Analysis report, open item 2: `Request` stores timestamps that `RequestHistory` also records. Which one is the source for the metrics? | Decided: `RequestHistory` is the source; the columns on `Request` are a copy written in the same transaction ([arch/components.md](arch/components.md), section 5.1). |
| 3 | Analysis report, open item 4: definition of an SLA breach for a completed request. | Decided: breached when `completedAt - createdAt > slaTargetMinutes`; cancelled requests are never breached ([arch/components.md](arch/components.md), section 5.2). Moved to `docs/requirements/backend-request-lifecycle.md` after this deliverable is approved, in a separate pull request, because this deliverable does not change `docs/requirements/`. |
| 4 | The charter leaves the AI provider to this report. | Decided (Abed): Google Gemini in the design phase; changed to **Groq** on the free tier, model `openai/gpt-oss-20b`, by Güney on 2026-11-22 after measurement showed the Gemini free tier missed the 3-second limit (D-AI-3). Reason, privacy trade-off and model status in section 6.1. |
| 5 | Two routes are new in the design and not yet in `src/app.js`, which the tests call: `GET /requests/:id/photo` and `GET /g/:qrToken/requests/:id/photo` (components.md, section 2). | Added to `src/app.js` together with the code. |
| 6 | The review showed that the release part of `claim-or-release-request` has two decisions (409 when the request is not `ASSIGNED` or is released twice at the same time, 403 when the caller is not the owner) that the behavioral model of the analysis phase did not draw. | Added to `docs/analysis/behavior/claim-or-release-request.puml` by its owner, Azra (commit `e4fc500`); the rules themselves come from US-LC-09 and backend-request-lifecycle.md. This is the only change to an analysis artifact in this phase. |
| 7 | `Request.idempotencyKey` is unique per room in `class/entities.puml`, `UNIQUE (roomId, idempotencyKey)`; the ER diagram of the analysis phase marks it unique across the table. | Deliberate change of this phase: a table-wide key would let a guest who sends another room's key receive that room's request (D-QR-1). Decision and reason in `arch/components.md`, section 5.3. The ER diagram is not changed, because analysis artifacts are not changed in this phase. |
| 8 | Points found in the review and left for the implementation, on purpose. | (a) `publish*` calls are drawn as asynchronous arrows; in code they are in-process calls that return at once, and the delivery to clients is asynchronous. (b) The SLA breach rate loads the matching rows into the API for `SlaService.isBreached`; the k6 test (D-DASH-4) decides whether it needs to move into SQL. (c) Triage writes the suggested priority after the creation commit, without a history record of its own (components.md, section 5.3). (d) The AI provider runs on the free tier, accepted for the demo (section 6.1). (e) The photo route reads the request with the access check of `RequestsService.read` or `readForRoom` before `openPhoto`; the diagrams do not draw this route. |
| 9 | The charter names Fly.io for the API, but new Fly.io accounts have no free tier (about 2 USD per machine per month), which conflicts with D-CICD-6. | Decided (Güney, 2026-11-23): Render free web services, one per environment, region Frankfurt, built from the root `Dockerfile`. Consequences: an idle service sleeps after 15 minutes and needs about a minute to wake, so performance tests and the demo warm it first; no pre-deploy command, so the pipeline runs the migration; 750 free instance hours per month for both services together. Details in CLAUDE.md section 1 and [arch/deployment.puml](arch/deployment.puml). |
| 10 | The charter names Cloudflare R2 for photos, but R2 needs a subscription with a payment method on file, which conflicts with D-CICD-6. | Decided (Güney, 2026-11-23): Tigris, S3-compatible, free allowance with no card (5 GB, free egress, EU region). The code uses provider-neutral names (`S3StorageService`, `S3_ENDPOINT` and the other `S3_*` settings), so changing the provider is a change of settings. Code: Nisanur's task 9; components.md updated in her pull request. |
| 11 | The web app was on Cloudflare Pages (`*.pages.dev`). On 2026-11-24 the staging site did not open from one team member's home network or from a mobile network in Turkey, while the API on `*.onrender.com` opened from both; the demo may run on a school or mobile network. | Decided (Güney, 2026-11-25): the web app is a Render static site per environment (`qrest-web-staging`, `qrest-web-production`), free, served from Render's CDN without sleeping, on the same domain as the API. The CI job deploys it through the Render API like the API; a rewrite rule (`/*` to `/index.html`) replaces the Pages `_redirects` file. Cost: Pages preview links, which the project did not use. A custom domain was the other option; it needs a paid registration (D-CICD-6). |

### 6.1 AI provider (open item 4, Abed)

**Decision.** The AI provider is Groq, called over its OpenAI-compatible HTTPS chat API on the free tier (a GroqCloud key). The model is `openai/gpt-oss-20b`. In the diagrams the participant stays "AI provider" (components.md); only the `LlmClient` configuration names the provider and model.

**Why the provider changed from Gemini to Groq (Güney, 2026-11-22).** Gemini was the choice of the design phase, before the code existed. When `LlmClient` was built and measured against the 108 labelled samples of `triage.eval-data.ts` with real keys (outside the repository, 2026-11-20/22), the Gemini free tier did not fit the 3-second budget (D-AI-3): `gemini-3.8-flash` answered `503` ("high demand") or took more than 20 s, and the models that did answer took 7–20 s. At `TIMEOUT_MS = 3000` every request therefore fell back to the keyword rules, so a Gemini demo would never actually show the model. Groq's `openai/gpt-oss-20b` answered the same set in ~0.5 s (median) and 1.5 s (slowest), which fits D-AI-3 comfortably. This is a configuration change only: the provider and model live in `LlmClient`, the diagrams keep the participant "AI provider", and the keyword-rules fallback is unchanged.

**Why Groq (`openai/gpt-oss-20b`).**

* **Fits the 3-second limit (D-AI-3).** Measured ~0.5 s median, 1.5 s slowest on the eval set, so most requests reach the model instead of the fallback — the opposite of Gemini's free tier here.
* **Always-free for the demo (charter, D-CICD-6).** The free tier needs no credit card, and its limits are enough for one demo hotel. When a limit or the 3-second deadline is hit, the keyword-rules fallback takes over (`triageSource` = `RULES` or `NONE`, D-AI-3), so a free-tier limit never fails a request.
* **Structured output.** Groq's chat API returns a JSON object (`response_format`), which `LlmClient.parseModelAnswer` validates against the active categories and the `LOW/NORMAL/HIGH` priorities, matching "HTTPS JSON API with structured output" in components.md: the model answers `{ category, priority }` directly.
* **Turkish and English (US-AI-01).** The model handles both, which triage needs (for example "Banyoyu su bastı" -> technical, HIGH).
* **Priority prompt.** The prompt defines HIGH as damage or harm if the request waits (water leaking, overflowing or flooding; sparks, shocks, burning smell; fire, smoke, gas; a safety or health risk) and tells the model to choose HIGH when unsure between NORMAL and HIGH for these; on the eval set this reached 100% category accuracy and 100% HIGH recall (D-AI-4), with the measurement limits noted below.

**Privacy trade-off (read with section 5.2), checked against Groq's own terms (2026-11-22).** Triage sends only the description and the category names, never the room, the photo or any identifier (US-AI-05); but a guest writes the description freely and may type a name or another personal detail into it, so that free text leaves the hotel. Groq's terms are more protective than Gemini's free tier was. Groq's Services Agreement §4.2 states that "Groq is not permitted to use Inputs or Outputs for training or fine-tuning any AI Model Services or other models" (absent the customer's explicit permission) and that "Groq does not access, use, store, or retain Inputs or Outputs except as necessary to provide the Cloud Services"; the GroqCloud "your data" documentation adds that "by default, Groq does not retain customer data for inference requests", keeping only temporary reliability/abuse logs for up to 30 days unless Zero Data Retention is enabled. So, unlike the earlier Gemini free-tier plan — where the free tier allowed Google to use the content to improve its products and human reviewers to read it, and the paid tier was the fix — Groq's standard terms already bar training on our inputs and default to no retention. Beyond that default, **Zero Data Retention is enabled for the QRest organization** (Güney, in the Groq console, 2026-11-23), so no request or answer is kept after processing, not even the temporary operational log. This keeps section 6.1 consistent with the data-minimisation rule in section 5.2. (Groq terms cited: console.groq.com services agreement and the "your data" page, read 2026-11-22.)

**Model status (checked November 2026).** `openai/gpt-oss-20b` is an open-weight model served on GroqCloud and was the one measured above. Model names and availability change often, so the exact model lives in one place, the `LlmClient` configuration (`GROQ_MODEL`), and defaults to `openai/gpt-oss-20b` when unset.

**Measurement limits.** The eval set (`triage.eval-data.ts`) is generated from templates, and the priority prompt names some of the same words ("leaking", "overflowing"), so the 100% figures are optimistic; a real, independently labelled corpus (US-AI-06 scenario 6.2) is still needed. Results vary between runs even at `temperature: 0`.

## 7. Use of AI

Every team member worked with an AI coding agent of their own choice, as in the previous phases. The pattern was the same for everyone: a person wrote or received a detailed task, the agent drafted the diagram or the text, and the person checked it before pushing.

* **Who decided.** The names of the components, modules and classes, the source of the time metrics and the SLA rule were decided by Nisanur and written in `arch/components.md` before the others started. The AI provider was chosen by Abed. The task split, the deployment and the non-functional decisions were decided by Güney.
* **What the agents did.** They turned the behavioral models of the analysis phase into sequence diagrams with the names of components.md, drafted the class diagrams from the ER diagram, and drafted the tables of section 5 and this report. Every diagram was rendered with PlantUML before it was pushed.
* **What was corrected.** The record is in the commit history of the `design_work` branch:
  * Abed's first triage and SLA diagrams used names that differed from components.md; they were corrected after Nisanur's check (commit `0a75503`).
  * The design did not say what a dashboard average with nothing to measure returns. The acceptance tests expect `"no data"`, not `0`, so the rule was added to match the tests (commit `c21d8e4`).
  * The first draft let any role claim a request; the design was narrowed to staff only, so a manager never becomes the owner (commit `36306db`).
  * The agent's first draft of the group task asked for repository classes next to `PrismaService`. Nisanur's design has no repositories, and the task was corrected before it was sent.
* **Corrected in the review.** Nisanur reviewed every diagram on pull request #7 against a fixed checklist (names, template, flow against the behavioral model, HTTP statuses, traceability, rendering). The review found three problems that would have reached the code:
  * the class diagram made the idempotency key unique across all rooms instead of per room (D-QR-1), fixed by Zeynep (commit `a451cd1`);
  * `create-request` and `suggest-triage` disagreed on who loads the active categories; `RequestsService` now reads them once and uses them for validation and triage (commit `280d71a`);
  * `receive-sla-alerts` did not follow the participant order of the template (commit `c09d4ec`).
  Smaller fixes aligned method names with the class diagram and added sources for two design choices (commits `bc9438e`, `9470a3f`, `2e1d0b6`, `6a69966`).
* **Corrected after the instructor's review.** The review of pull request #7 asked for changes: `src/` has only stubs, so the code cannot confirm the diagrams; minor design issues; and inconsistencies between the class diagram and the sequence diagrams, without naming them. The code is not part of this deliverable: it is due on 30.11.2026, and the repository skeleton with the module and class names of these diagrams starts right after this deliverable, in a separate pull request (section 6, item 1). A separate agent session, which had not written any of the diagrams, compared every call in the sequence diagrams with the class diagram and listed 30 findings with file and line. The strongest ones were signatures that could not be built as drawn: `RequestsService.create` returned only a `Request`, so the controller could not choose between 201 and 200; `TriageService.suggest` did not receive the guest's category but suggested a staff member from its department; `RealtimeService` had to read data it had no access to. The team lead verified a sample of the findings in the files before acting on them and made three decisions: one insert decides whether a request is new (no read before it), a photo is stored before its request, and the suggested assignee follows the guest's category. Nisanur changed the names and signatures first (commits `0dc2c35`, `09a5150`); the sequence diagrams of Nehir, Azra and Abed were then updated by Güney as project manager, because of the deadline, with one commit per owner (`9f73aca`, `9e73cce`, `25b86be`, `b0029b4`). Every call in the nine sequence diagrams was then checked again against the class diagram by a script.
* **Checked by the team lead.** Before the pull request, every diagram was rendered, and the report was compared with components.md. In the first round, mismatches between files were sent back to their owners instead of being fixed by the agent, because each person edits only their own files.
