# QRest
Istanbul Bilgi University CMPE331 Lecture Project

QR-based hotel service requests. Design: [docs/design/REPORT.md](docs/design/REPORT.md); names of every module and class: [docs/design/arch/components.md](docs/design/arch/components.md).

## Repository layout

| Path | What it is |
|---|---|
| `apps/api` | NestJS API (REST, Socket.IO, SSE) and the Prisma schema |
| `apps/web` | React single-page application (guest, staff, manager, admin) |
| `packages/shared` | Types shared by both: enums, event names |
| `tests/` | Acceptance tests, one file per user story ([tests/README.md](tests/README.md)) |
| `src/app.js` | `createApp()` for the tests; returns the Nest app from `apps/api` |
| `ci/` | The expected-failures list and its checker (D-CICD-1) |

## Architecture

QRest has three parts that run apart from each other: a single-page application in the browser, one API that holds every rule, and a PostgreSQL database. Photos go to a private object store, and an AI provider suggests a category and a priority for each new request. The names of every module, class, route and event come from [components.md](docs/design/arch/components.md); where each part runs is in the [deployment diagram](docs/design/arch/deployment.png).

![Components and interfaces](docs/design/arch/architecture.png)

### Components

| Component | What it does | Technology |
|---|---|---|
| Web app (`apps/web`) | One SPA with four parts: the guest interface (`/g/:qrToken`, no login), the staff screens, the manager dashboard and the admin screens | React 18, Vite, TanStack Query, Tailwind CSS |
| API (`apps/api`) | The only backend: REST for every action, Socket.IO for the staff screens, SSE for the guest | NestJS 11, Express 5, Prisma 6 |
| Shared package (`packages/shared`) | Enums, error codes and event names that the web app and the API both import, so neither side redefines them | TypeScript |
| PostgreSQL | All data; schema in `apps/api/prisma/schema.prisma`, every change is a migration | PostgreSQL (Neon in the deployment) |
| Photo storage | Private bucket for request photos; a photo reaches a browser only through an API route that checks the login or the room token (D-FORM-2) | Any S3-compatible service (`S3_*` settings), Tigris in the deployment; the local disk outside production |
| AI provider | Suggests a category and a priority from the description, with a 3-second limit; after it, keyword rules decide (D-AI-3) | `apps/api/src/triage/` |

### Backend modules

One NestJS module per folder in `apps/api/src/`. The classes of each module and which class uses which are in [components.md, section 2](docs/design/arch/components.md#2-backend-modules-nestjs) and [backend-services.puml](docs/design/class/backend-services.png).

| Folder | Responsibility |
|---|---|
| `auth/` | Log in, refresh, log out; Argon2id password hashes; the global guards `JwtAuthGuard` (401) and `RolesGuard` (403) |
| `qr-access/` | Signs and checks the room QR tokens; `QrTokenGuard` turns `:qrToken` into a room on every guest route |
| `requests/` | Creates, lists, reads and changes requests. `RequestLifecycleService` is the only class that changes a request's status, and `SlaService` checks the SLA targets every 30 seconds |
| `realtime/` | The Socket.IO gateway `/staff`, the guest SSE stream, and `RealtimeService`, the one place other modules call to publish an event |
| `triage/` | The AI suggestion and its keyword fallback; it suggests, it never assigns (D-3) |
| `dashboard/` | Metrics computed in SQL from the status history, in the hotel's time zone |
| `admin/` | Rooms, staff accounts, categories, QR codes (PNG per room, PDF for many); deactivates, never deletes (D-ADMIN-1) |
| `storage/` | Puts and gets photos; no routes of its own |
| `prisma/` | `PrismaService`, the only data access |
| `health/` | `GET /health`: API version and database status |
| `common/` | The error filter and the body validation shared by every module |

### A request, from scan to rating

Sequence diagrams: [create a request](docs/design/sequence/create-request.png), [claim or release](docs/design/sequence/claim-or-release-request.png), [follow the status](docs/design/sequence/follow-request-status.png).

1. The guest scans the QR code in the room. The link is `/g/<qrToken>`; the web app calls `GET /g/:qrToken/resolve`, and `QrTokenGuard` checks the token's signature and that the room is still active. The room comes only from the token, never from a body (D-QR-2).
2. The guest sends the form: `POST /g/:qrToken/requests`. The API stores the request as `CREATED`, keeps the AI suggestion next to it without assigning anyone (D-3), and announces `request.created` to the staff of the category's department and to the managers.
3. A staff member claims it (`ASSIGNED`), starts it (`IN_PROGRESS`) and completes it (`DONE`). Each change and its `RequestHistory` record are written in one transaction; the update only succeeds if the status and the assignee are still the ones that were read, so of two changes at the same time one gets 409 (`INVALID_TRANSITION`). After the write, the staff screens get `request.updated` and the guest's open page gets `{ id, status }`.
4. Within 24 hours of `DONE` the guest may rate it (`RATED`, D-6).

```
CREATED -> ASSIGNED -> IN_PROGRESS -> DONE -> RATED
```

A staff member may release an `ASSIGNED` request back to `CREATED`. A guest may cancel while it is `CREATED` or `ASSIGNED` (D-2); a manager may cancel and reassign. The full transition table is in `RequestLifecycleService`.

### Real-time: two channels

| | Staff, managers | Guest |
|---|---|---|
| Channel | Socket.IO, namespace `/staff` | Server-Sent Events, `GET /g/:qrToken/stream` |
| Who may listen | Access token in the handshake `auth.accessToken`; refused with `UNAUTHENTICATED` | Room token in the path |
| What arrives | `request.created`, `request.updated`, `sla.breached`; staff only for their own department (`department:<id>`), managers for all (`managers`) | `request.updated` with `{ id, status }`, only for the room's requests; a `keep-alive` every 25 s |

Why two channels: a staff member is logged in and follows a whole department, so the connection is grouped into rooms. A guest has no account and only listens to one room's requests; SSE is plain HTTP in one direction, and the browser reconnects by itself.

Events only announce; every change still goes through REST (D-RT-4). After a reconnect, the staff screens read the queue again with `GET /staff/requests` (US-RT-03). The API runs as one instance; a Redis adapter for Socket.IO is prepared for more, not active.

## API

REST with JSON bodies; `multipart/form-data` when a guest attaches a photo. This section says how to call the API. The full list of routes, with the roles and the checks of each, is in [components.md, sections 2 and 2.2](docs/design/arch/components.md#22-who-may-call-each-route); that file is the source of truth, and a route is renamed there first.

### Authentication

- **Staff, managers, admins.** `POST /auth/login` with `{ username, password }` answers `{ accessToken, refreshToken }`. Send the access token as `Authorization: Bearer <accessToken>`. It lives 15 minutes; `POST /auth/refresh` with `{ refreshToken }` gives a new one, and the refresh token lives 7 days. `POST /auth/logout` with `{ refreshToken }` revokes it.
- **Guests.** No account. The QR token in the path (`/g/:qrToken/...`) is the guest's only credential, and it names the room.
- **Default closed.** `JwtAuthGuard` and `RolesGuard` are global: a route needs an access token unless it is marked `@Public()`, so a forgotten decorator gives 401, never an open route. The roles are `STAFF`, `MANAGER`, `ADMIN`. The web app may hide what a role cannot do, but the API checks roles, department and ownership itself (403).
- **Known limit.** An access token issued before an account is deactivated keeps working until it expires (at most 15 minutes); the refresh tokens are revoked at once.

### Routes by caller

| Routes | Who may call them |
|---|---|
| `POST /auth/login`, `POST /auth/refresh`, `GET /categories`, `GET /health` | Anyone |
| `POST /auth/logout` | `STAFF`, `MANAGER`, `ADMIN` with a valid access token; only their own refresh token |
| `/g/:qrToken/...`: resolve, create, list, read, cancel and rate requests, read a photo, the SSE stream | A guest with a valid room token; only that room's requests, and a finished one only for 24 hours (D-QR-3) |
| `GET /staff/requests` (the open queue), `GET /requests/:id`, `/history`, `/photo`; `POST /requests/:id/claim`, `/release`, `/start`, `/complete` | `STAFF` for their own department; claim, release, start and complete only by staff, and the last three only by the holder |
| `POST /requests/:id/transition`, `PATCH /requests/:id/priority`, `GET /departments` | `STAFF`, `MANAGER`, `ADMIN`; a change is checked against the transition table and the caller's department |
| `POST /requests/:id/reassign`, `/cancel`; `PATCH /requests/:id/category` | `MANAGER`, `ADMIN` |
| `/dashboard/metrics`, `/dashboard/staff`, `/triage/...` | `MANAGER`, `ADMIN` |
| `/admin/...`: rooms, staff accounts, categories, QR codes | `ADMIN` |

Conventions (CLAUDE.md, section 5):

- Bodies carry ids with the field names of the schema (`categoryId`, `departmentId`, `staffId`), never a name. Room numbers are strings (`"101"`).
- Answers carry the id and a readable key side by side: `categoryId` and `category` (the English name), `assignedStaffId` and `assignee` (the username).
- Creating a request with the same idempotency key twice from the same room gives one request: 201 the first time, 200 with the same request after that.

### Calling it from a browser (CORS)

The web app and the API run on different origins (two Render services, `qrest-web-*` and `qrest-api-*`; locally Vite on port 5173 and the API on 3000), so the browser asks the API whether the web app may read its answers. The API allows exactly one origin: the origin of `PUBLIC_GUEST_BASE_URL`, because the guest link in every QR code and the staff screens are the same SPA. Outside production, with the variable unset, that is `http://localhost:5173`; open the web app there, not at `127.0.0.1` or on another port. No cookies are involved (authentication is the Bearer header), and Socket.IO needs no CORS rule because the web app uses the WebSocket transport only. CORS is a browser rule, not access control: the guards above still check every call. Details: [components.md, section 4](docs/design/arch/components.md#4-names-inside-the-api-that-other-diagrams-need) and PR #23.

### Security headers

Every API answer, including errors, 404s, CORS preflights and the SSE stream, carries `X-Content-Type-Options: nosniff` and `Strict-Transport-Security: max-age=31536000`, and no `X-Powered-By`. They are set in `apps/api/src/http-app.ts`, the file both the server and the test suite build the app from (PR #63, after the OWASP ZAP scan on staging, D6). No package is used. Browsers ignore HSTS on plain HTTP, so local development on `http://localhost` is not affected.

### Errors

Every error has the HTTP status and a body `{ code, message }`. The `code` is for the program and the `message` only for a developer: the web app turns the code into a Turkish or English sentence (D-I18N-3). One status can have several codes, so the web app can tell "wrong password" from "your session has expired".

A 400 lists every invalid field at once. The guest form answers this way, and also gives back what the guest entered in `submitted`, so the form keeps its fields (US-FORM-03 3.3):

```json
{
  "code": "VALIDATION_FAILED",
  "message": "The form has invalid fields",
  "errors": { "description": "TOO_LONG", "categoryId": "UNKNOWN_CATEGORY" },
  "submitted": { "categoryId": "…", "description": "…" }
}
```

| Status | Codes |
|---|---|
| 400 | `VALIDATION_FAILED`, with a `FieldErrorCode` per field (`REQUIRED`, `INVALID`, `TOO_LONG`, `UNKNOWN_CATEGORY`, `UNSUPPORTED_TYPE`, `TOO_LARGE`, ...) |
| 401 | `INVALID_CREDENTIALS` (log in), `UNAUTHENTICATED` (access token), `REFRESH_TOKEN_INVALID`, `QR_TOKEN_INVALID` (guest routes) |
| 403 | `FORBIDDEN_ROLE`, `OTHER_DEPARTMENT`, `NOT_REQUEST_OWNER`, `ACTOR_NOT_ALLOWED`, `REQUEST_NOT_VISIBLE` (guest) |
| 404 | `NOT_FOUND` |
| 409 | `INVALID_TRANSITION`, `ALREADY_EXISTS`, `LAST_ADMIN`, `HAS_OPEN_REQUESTS` (with the list in `openRequests`) |
| 503 | `PHOTO_STORAGE_UNAVAILABLE` |

Every code, with the case it stands for, is in `ApiErrorCode` and `FieldErrorCode` in [packages/shared/src/index.ts](packages/shared/src/index.ts).

## Branches and pull requests

- `main` holds what is delivered. Changes arrive only through a pull request with a green CI and one approving review; nobody pushes to `main` directly. Since 2026-11-26 GitHub enforces this on `main` (branch protection, available through GitHub Pro for Education): a pull request with one approval, which a later commit dismisses, and the CI jobs `test`, `secret-scan`, `static-analysis` and `docker-build` green; no force push. Who approves and who merges is still kept by the team (CLAUDE.md section 3).
- Work happens on short-lived branches named `feat/<topic>`, `fix/<topic>`, `test/<topic>` or `docs/<topic>`, created from `main`.
- A pull request describes what changed, which tests turned green, every new package, and links the review issue it fixes (`#15`).
- After the merge the branch is deleted.
- The full rules for the team and for AI coding agents are in [CLAUDE.md](CLAUDE.md).

## Versions

Semantic versioning, one version for the whole repository (the `version` field of every `package.json`). `GET /health` reports it (or `APP_VERSION` when the deployment sets it).

- Each delivered milestone on `main` gets an annotated tag `vMAJOR.MINOR.PATCH` and a GitHub release.
- Until the final submission the major version is 0: a new milestone raises MINOR, a fix after a delivery raises PATCH. The final code is `v1.0.0`; `v1.0.1` adds the Software Testing Report and the documents merged after it and is the tag of the submitted zip.

| Tag | Milestone |
|---|---|
| `v0.3.0` | Requirements, analysis and design delivered; backend, real-time, guest and staff apps against the design, CI with tests, secret scan and Semgrep |
| `v1.0.0` | Final code delivery: the guest and staff apps against the real API and real-time, deployed to staging and production; AI triage with Groq and the keyword fallback; security headers from the ZAP scan; unit tests for D1 |
| `v1.0.1` | Code submission: the Software Testing Report (`docs/testing/REPORT.md`, #62) and its last fixes (#84 to #88), k6 and OWASP ZAP preparation (#44), the rehearsal checklists (#82) and the agents' rules (`CLAUDE.md`); `apps/` and `packages/` unchanged since `v1.0.0` |

## Deployment

Two environments of the same shape that share no database, bucket or secret (US-CICD-05). Diagram: [deployment.puml](docs/design/arch/deployment.png).

| | Staging | Production |
|---|---|---|
| Deployed by | every push to `main` (a merged pull request) | a tag `v*` on a commit of `main` |
| Web app | Render static site `qrest-web-staging` | Render static site `qrest-web-production` |
| API | Render web service `qrest-api-staging` | Render web service `qrest-api-production` |
| Database | Neon project `qrest-staging` | Neon project `qrest-production` |
| Photos | private Tigris bucket (staging) | private Tigris bucket (production) |
| Data | demo data from the seed, passwords from `SEED_PASSWORD` | no demo data, one admin account from secrets |

Live staging: web app https://qrest-web-staging.onrender.com, API https://qrest-api-staging.onrender.com (`/health`). Live production: web app https://qrest-web-production.onrender.com, API https://qrest-api-production.onrender.com (`/health`). Both run on Render's free plan and sleep after 15 minutes without traffic; the first request then takes about a minute.

**How a deployment runs** (`.github/workflows/ci.yml`, jobs `deploy-staging` and `deploy-production`). The job starts only when the tests, the secret scan, Semgrep and the image build are green (D-CICD-2). Then:

1. `prisma migrate deploy` against the environment's database. Render's free plan has no pre-deploy command, so the migration runs here. A failed migration stops the job before any new code goes live, so every migration must also work with the version still running.
2. [`ci/deploy-render.sh`](ci/deploy-render.sh) asks the Render API to deploy exactly the commit that was tested, waits until Render reports it `live`, then calls `GET /health` until it answers `ok`. If the deploy fails or `/health` does not answer `ok`, the job fails and the run is red (D-CICD-3). Render lists zero-downtime deploys only for its paid plans, so on the free plan a new version may replace the old one with a short gap, and a version that fails to start is not guaranteed to leave the old one serving; this is not yet checked on a real deployment.
3. The same script deploys the same commit to the environment's Render static site. Render builds the web app with `VITE_API_URL` from the site's own environment, and the script checks that `GET /` answers 200. A rewrite rule in the site's settings (`/*` to `/index.html`, Rewrite) serves the single-page app for links like `/g/<token>`.

**Settings.** None is in the repository (B6):

- The API's own settings (`DATABASE_URL`, `QR_SECRET`, `JWT_SECRET`, `S3_*` (Tigris: `S3_ENDPOINT=https://t3.storage.dev`), `GROQ_API_KEY`, `PUBLIC_GUEST_BASE_URL`, `NODE_ENV=production`) are set in each Render service's environment.
- GitHub secrets, for the pipeline only: `RENDER_API_KEY`, `RENDER_SERVICE_ID_STAGING`, `RENDER_SERVICE_ID_PRODUCTION`, `DATABASE_URL_STAGING`, `DATABASE_URL_PRODUCTION` (Neon's direct, not pooled, connection string), `RENDER_SERVICE_ID_WEB_STAGING`, `RENDER_SERVICE_ID_WEB_PRODUCTION`.
- GitHub repository variables, not secret: `API_URL_STAGING`, `API_URL_PRODUCTION`, `WEB_URL_STAGING`, `WEB_URL_PRODUCTION`.
- The web app's only setting, `VITE_API_URL` (not secret), is set in each static site's environment, together with `NODE_VERSION`.

The environment is in the secret's name because GitHub Environments needed GitHub Pro on a private repository when the pipeline was built; the account has it since 2026-11-26, and the secrets stay as they are until the submission.

**Free plan limits** (D-CICD-6). A Render free web service (the API) sleeps after 15 minutes without traffic and needs about a minute to wake; a static site (the web app) does not sleep. Before a demo, a k6 run or a ZAP scan, call `/health` until it answers. The two API services share 750 free instance hours a month, so nothing keeps them awake on a timer.

## Run it

Needs Node.js 22 or newer and pnpm 10 (`corepack enable` or `npm i -g pnpm@10`).

```bash
pnpm install
pnpm test                     # builds apps/api, then runs the tests
pnpm --filter @qrest/api start
pnpm --filter @qrest/web dev
```

`GET /health` and the tests that call it need a PostgreSQL database: set `DATABASE_URL` (for example `postgresql://localhost:5432/qrest`). Without it the API still starts and `/health` answers 503.

## Tests that fail by design

Most acceptance tests fail until their feature is built. CI does not use Jest's exit code: `ci/check-expected-failures.js` fails the job only for a failure that is not on `ci/expected-failures.json`, or for a listed test that now passes. When your feature makes tests pass, remove them from the list in the same pull request:

```bash
# The same test-only values as .github/workflows/ci.yml; never real secrets.
export DATABASE_URL="postgresql://$(whoami)@localhost:5432/qrest_dev"
export QR_SECRET=test-qr-secret-do-not-use-in-production
export JWT_SECRET=test-jwt-secret-do-not-use-in-production
export PUBLIC_GUEST_BASE_URL=https://guest.qrest.test

pnpm test --json --outputFile=jest-results.json
node ci/check-expected-failures.js jest-results.json          # what changed
node ci/check-expected-failures.js jest-results.json --write  # rewrite the list, then review the diff
```

Set these as CI does. Without `DATABASE_URL` the health and logging tests fail only because there is no database. Without `QR_SECRET` and `JWT_SECRET` the API signs with a random key of its own, the tests sign their QR tokens with the test key, and the guest tests fail with 401.

## Static analysis

CI runs [Semgrep](https://semgrep.dev) with the `p/typescript` and `p/nodejs` rule packs on every pull request; a finding fails the job, and the report is kept as the `semgrep-sarif` artifact of the run. The charter names CodeQL, but the CodeQL terms allow free use only on open-source code (and for academic research); on a private repository it needs GitHub Advanced Security. Semgrep's rules may be used for internal purposes on private code. If the repository becomes public, CodeQL can be added next to it.

The `coverage` job also runs [SonarQube Community Edition](https://www.sonarsource.com/open-source-editions/sonarqube-community-edition/) (Issue #15 D5) on a throwaway server inside the CI run, with the c8 coverage report; the code does not leave the runner. The quality gate, measures, issues and security hotspots are kept as the `sonarqube-report` artifact. Settings are in `sonar-project.properties`; results are summarised in `docs/testing/REPORT.md` section 8.

Run it locally: `pip install semgrep==1.183.0`, then `semgrep scan --config p/typescript --config p/nodejs --metrics=off --error apps packages src ci`.
