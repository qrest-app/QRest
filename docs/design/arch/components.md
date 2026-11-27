# Components, Modules and Interfaces

Owner: Nisanur

This file fixes the names of the parts of QRest. Every architecture, class and sequence diagram uses exactly these names, and the code uses them as class and folder names. **One name per thing:** if a name here is wrong, change it here first and tell the group; do not use a second name in a diagram.

Sources: charter section 4 (stack), [deployment.puml](deployment.puml) (Güney), `docs/requirements/*.md` (user stories and design decisions), [../../analysis/data/er-diagram.puml](../../analysis/data/er-diagram.puml) (entity and field names), `src/app.js` (the routes the tests already call).

Written before the code (design phase) and kept in step with it since the code phase (PR #13): the code in `apps/api` implements the names, routes and rules below. A change in one is made in the other in the same pull request.

## 1. Components

| Component | What it is | Technology |
|---|---|---|
| **Web app** (`apps/web`) | One single-page application with four parts: **Guest interface** (opened at `/g/:qrToken`, no login), **Staff screens** (request queue), **Manager dashboard** (metrics and SLA alerts) and **Admin screens** (rooms, staff accounts, categories, QR codes). The last three open after login. | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Socket.IO client, EventSource; static files on a Render static site per environment (Cloudflare Pages until 2026-11-25, Design Report decision 11) |
| **API** (`apps/api`) | The only backend. Holds every rule of the system. Serves REST for every action, Socket.IO for the staff screens and SSE for the guest status view. | Node.js, NestJS, TypeScript, Prisma; one Docker container on Render |
| **Shared package** (`packages/shared`) | TypeScript types used by both the Web app and the API: enums (`RequestStatus`, `RequestPriority`, `UserRole`, `ActorType`, `TriageSource`), request and response shapes, API error codes (D-I18N-3) and real-time event names. No runtime code with rules. | TypeScript, pnpm workspace |
| **PostgreSQL** | The database. Tables and fields as in the ER diagram. | PostgreSQL on Neon, accessed only through Prisma |
| **Photo bucket** | Private object storage for request photos. Objects are never public; the key is stored in `Request.imageObjectKey`. | Any S3-compatible service; Tigris in the deployment (Güney, 2026-11-23: Cloudflare R2 asks for a payment method, D-CICD-6). Local disk outside production |
| **AI provider** | External LLM service that suggests a category and a priority from the description. Chosen in the design phase: Google Gemini; changed to **Groq** (Güney, 2026-11-22) after the Gemini free tier missed the 3-second limit (D-AI-3). Abed, REPORT.md section 6.1. In diagrams the participant is always **AI provider**, so a change of provider changes no diagram. | Groq API (OpenAI-compatible), model `openai/gpt-oss-20b`, free tier; HTTPS JSON with structured output |
| **Redis** | Prepared, not active. Only needed as the Socket.IO adapter when the API runs on more than one instance (charter, Out-of-Scope). | Upstash Redis |

In diagrams, the four parts of the Web app may be drawn separately (for example "Guest interface" and "Staff screens") when the difference matters; in a sequence diagram the participant is always **Web app**.

## 2. Backend modules (NestJS)

Each row is one NestJS module in `apps/api/src/<module>/`. Class names are exactly the names the code will use.

| Module | Responsibility | Classes | Routes it owns (from `src/app.js`) | User stories |
|---|---|---|---|---|
| **AppModule** | Root module. Imports every module below, registers `JwtAuthGuard` and `RolesGuard` as global guards and `ApiExceptionFilter` as the global error filter. The logging middleware and the security headers are added in `http-app.ts`, in front of Nest, so they also cover answers that Nest gives before a controller. | `ApiExceptionFilter` (every error answer carries a code, D-I18N-3), `RequestLoggingMiddleware` (one JSON log line per HTTP request, `X-Request-Id`, QR tokens logged as `/g/:qrToken`) | none | US-CICD-04 |
| **PrismaModule** | The only data access layer. Global module, so every service can inject it. | `PrismaService` (extends `PrismaClient`) | none | all |
| **AuthModule** | Log in, refresh, log out. Password hashing. Checks the access token and the role on every protected route. | `AuthController`, `AuthService`, `PasswordService` (Argon2id hash and verify), `JwtAuthGuard` (401), `RolesGuard` (403), decorators `@Public()` and `@Roles()` | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | US-AUTH-01 to 05 |
| **QrAccessModule** | Signs and checks room tokens. Turns `:qrToken` into a `Room` for every guest route. | `QrAccessController`, `QrTokenService` (HMAC sign and verify, as `src/qr-token.js`), `QrTokenGuard` (401) | `GET /g/:qrToken/resolve` | US-QR-01, 02, 04 |
| **RequestsModule** | Creates requests, lists and reads them, and changes them. After creation, `RequestLifecycleService` is the **only** class that changes the lifecycle fields of a `Request` (status, assignee, category, priority and their timestamp copies) and the only one that writes `RequestHistory`. Two narrow exceptions: `RequestsService.create` writes the new row, its first `RequestHistory` record and the fields filled during creation; `SlaService` writes only `slaAlertedAt` (section 5.1). | `GuestRequestsController`, `StaffRequestsController`, `RequestsService` (create, list, read, guest visibility rule D-QR-3; the staff queue holds only open requests, `CREATED`, `ASSIGNED` and `IN_PROGRESS` (a done request leaves the queue, US-LC-03; a cancelled one does not stay in it, US-LC-07; both stay readable through `GET /requests/:id` and are counted on the dashboard), and is ordered by priority, `HIGH` first, then by `createdAt`, US-AI-02 2.1), `RequestLifecycleService` (transition table, claim, release, start, complete, cancel, rate, reassign, category and priority change), `SlaService` (breach rule, periodic check) | Guest: `POST /g/:qrToken/requests`, `GET /g/:qrToken/requests`, `GET /g/:qrToken/requests/:id`, `POST /g/:qrToken/requests/:id/cancel`, `POST /g/:qrToken/requests/:id/rate`, `GET /g/:qrToken/requests/:id/photo` (new). Staff: `GET /staff/requests`, `GET /requests/:id`, `GET /requests/:id/history`, `GET /requests/:id/photo` (new), `POST /requests/:id/claim`, `/release`, `/start`, `/complete`, `/reassign`, `/cancel`, `/transition`, `PATCH /requests/:id/category`, `PATCH /requests/:id/priority` | US-LC-01 to 11, US-FORM-02 to 04, US-QR-02, US-AI-02, US-RT-03 (catch-up through `GET /staff/requests`) |
| **RealtimeModule** | Announces changes. Carries no rule of its own (D-RT-4): every change still goes through REST. | `RealtimeGateway` (Socket.IO, namespace `/staff`), `GuestStreamController` (SSE), `RealtimeService` (the one place other modules call to publish an event) | `GET /g/:qrToken/stream` (SSE); Socket.IO connection on `/staff` | US-RT-01 to 06 |
| **TriageModule** | Suggests category, priority and assignee. Never assigns (D-3). | `TriageController`, `TriageService` (`suggest`, `suggestForText`, `classifyByRules`, `suggestAssignee`, `evaluate`), `LlmClient` (HTTPS call to the AI provider with a 3-second limit, `parseModelAnswer`) | `POST /triage/suggest`, `GET /triage/eval` | US-AI-01, 03, 04, 05, 06 |
| **DashboardModule** | Computes the metrics in PostgreSQL. Only the SLA breach rate is computed in the API, with `SlaService.isBreached` over the matching rows, so the breach rule exists in one place. | `DashboardController`, `DashboardService` | `GET /dashboard/metrics`, `GET /dashboard/staff` | US-DASH-01 to 07 |
| **AdminModule** | Rooms, staff accounts, categories and QR codes. Deactivates, never erases (D-ADMIN-1). | `RoomsController`, `StaffAccountsController`, `CategoriesController`, `QrCodesController`, `RoomsService`, `StaffAccountsService`, `CategoriesService`, `QrCodesService` | `POST /admin/rooms`, `DELETE /admin/rooms/:number`, `POST /admin/staff`, `PATCH /admin/staff/:username`, `POST /admin/staff/:username/deactivate`, `POST /admin/staff/:username/password`, `POST /admin/categories`, `PATCH /admin/categories/:id`, `DELETE /admin/categories/:id`, `GET /categories`, `POST /admin/rooms/:number/qr`, `GET /admin/rooms/:number/qr.png`, `POST /admin/rooms/qr.pdf`; for the admin screens (Güney, PR #11): `GET /admin/rooms`, `GET /admin/staff`, `GET /admin/categories`, `GET /departments` (in `CategoriesController`) | US-ADMIN-01 to 05, US-QR-03, US-FORM-01 |
| **StorageModule** | Stores and reads photos in the photo bucket. Has no routes: the photo routes are in RequestsModule, where the access rule is checked. | `StorageService` (`putPhoto`, `getPhoto`), with two implementations: `S3StorageService` (the photo bucket) and `LocalStorageService` (the local disk, used when no `S3_*` setting is set; never in production) | none | US-FORM-03 |
| **HealthModule** | Says whether the API and the database work. | `HealthController` | `GET /health` | US-CICD-02, 03 |

**Two routes beyond the first test list.** `GET /requests/:id/photo` and `GET /g/:qrToken/requests/:id/photo` were not among the routes the tests called. D-FORM-2 needs an endpoint that checks the login or the room token before it returns a photo, and the create response has a `photoUrl` (test `US-FORM-03`). Both are implemented, in `StaffRequestsController` and `GuestRequestsController`.

### 2.1 Which class uses which

| Class | Uses |
|---|---|
| `AuthService` | `PrismaService`, `PasswordService`, `JwtService` (from `@nestjs/jwt`) |
| `JwtAuthGuard` | `JwtService` |
| `QrTokenGuard` | `QrTokenService`, `PrismaService` (room still active, US-QR-01 1.4) |
| `RequestsService` | `PrismaService`, `TriageService`, `StorageService`, `RealtimeService` |
| `RequestLifecycleService` | `PrismaService`, `RealtimeService` |
| `SlaService` | `PrismaService`, `RealtimeService` |
| `TriageService` | `LlmClient`, `PrismaService` (active categories in `suggestForText`, staff workload) |
| `DashboardService` | `PrismaService`, `SlaService` (breach rule) |
| `StaffAccountsService` | `PrismaService`, `PasswordService`, `AuthService` (revokes the refresh tokens of a deactivated account) |
| `QrCodesService` | `QrTokenService`, `PrismaService` |
| `RealtimeGateway` | `JwtService` (handshake check, US-RT-05 5.1) |
| `GuestStreamController` | `RealtimeService` |
| `RealtimeService` | `RealtimeGateway`, `PrismaService` (department of `Request.categoryId`, `Room.roomNumber`) |
| `HealthController` | `PrismaService` |

`TriageService` has two entry points. `suggest(description, categoryId, categories)` is called by `RequestsService` during creation with the active categories it has already read; the assignee is suggested from the department of `categoryId`, the category the guest chose. `suggestForText(description)` is called by `TriageController` (`POST /triage/suggest`) and loads the active categories itself through `PrismaService`.

`RealtimeService` reads the routing data itself through `PrismaService` (section 4, "Publishing an event"), so callers pass only the `Request`.

`RealtimeModule` imports only `QrAccessModule` (for `QrTokenGuard` on `GET /g/:qrToken/stream`) and `AuthModule` (for the `JwtService` of `RealtimeGateway`); no cycle: neither imports a feature module, and the feature modules call `RealtimeService`, never the other way round.

### 2.2 Who may call each route

`JwtAuthGuard` and `RolesGuard` are global. A route without `@Public()` needs a valid access token, so a forgotten decorator gives 401, never an open endpoint. Department and owner checks need the `Request` row, so they are done in the services, not in a guard: the STAFF department check for reads (`GET /requests/:id`, `/history`, `/photo`) in `RequestsService.read` and `RequestsService.history`, and the department and owner checks for changes in `RequestLifecycleService`.

| Routes | Guard | Roles | Checked in the service |
|---|---|---|---|
| `POST /auth/login`, `POST /auth/refresh`, `GET /health`, `GET /categories` | `@Public()` | anyone | |
| `POST /auth/logout` | `JwtAuthGuard` | STAFF, MANAGER, ADMIN | the refresh token belongs to the logged-in user |
| `/g/:qrToken/...` (all guest routes, SSE stream included) | `@Public()` + `QrTokenGuard` | guest (room token) | request belongs to the room (403, D-QR-1); 24-hour rule (D-QR-3) |
| `GET /staff/requests`, `GET /requests/:id`, `GET /requests/:id/history`, `GET /requests/:id/photo` | `JwtAuthGuard`, `RolesGuard` | STAFF, MANAGER, ADMIN | STAFF: only the own department |
| `POST /requests/:id/claim`, `/release`, `/start`, `/complete` | `JwtAuthGuard`, `RolesGuard` | STAFF | transition table (409); claim: own department (403); release, start, complete: owner only (403) |
| `POST /requests/:id/transition`; `PATCH /requests/:id/priority` | `JwtAuthGuard`, `RolesGuard` | STAFF, MANAGER, ADMIN | transition table (409), actor of the cell, department, owner (403) |
| `POST /requests/:id/reassign`, `POST /requests/:id/cancel`, `PATCH /requests/:id/category` | `JwtAuthGuard`, `RolesGuard` | MANAGER, ADMIN | transition table (409); reassign: the new staff member is in the request's department (403); category only in `CREATED` (D-AI-5) |
| `/dashboard/...`, `/triage/...` | `JwtAuthGuard`, `RolesGuard` | MANAGER, ADMIN | |
| `GET /departments` | `JwtAuthGuard`, `RolesGuard` | STAFF, MANAGER, ADMIN | |
| `/admin/...` | `JwtAuthGuard`, `RolesGuard` | ADMIN | |
| Socket.IO `/staff` | `RealtimeGateway` checks the access token at the handshake | STAFF, MANAGER, ADMIN | joins room `department:<departmentId>` (STAFF) or `managers` (MANAGER, ADMIN) |

## 3. Interfaces between components

| From | To | Protocol | What passes over it |
|---|---|---|---|
| Web app (Guest interface) | API | REST over HTTPS | `/g/:qrToken/...` and `GET /categories`. JSON; `multipart/form-data` when a photo is attached. No login; the room comes only from the token (D-QR-2). |
| Web app (Guest interface) | API | SSE over HTTPS | `GET /g/:qrToken/stream`. Server to browser only. Event `request.updated` with the request id and the new status, only for requests of that room (US-RT-04). |
| Web app (Staff screens, Manager dashboard, Admin screens) | API | REST over HTTPS | Every staff, manager and admin action. Header `Authorization: Bearer <accessToken>`. Errors as `{ code, message }`; the Web app turns `code` into a sentence (D-I18N-3). |
| Web app (Staff screens, Manager dashboard) | API | Socket.IO over WSS | Namespace `/staff`, access token in the handshake `auth`. Server to client only: `request.created`, `request.updated`, `sla.breached`. Events only announce; after a reconnect the Web app calls `GET /staff/requests` (US-RT-03, D-RT-4). |
| API | PostgreSQL | SQL via Prisma, over TLS | All reads and writes. Status changes and their `RequestHistory` record in one transaction. |
| API | Photo bucket | S3 API over HTTPS | Put and get of photo objects. Key stored in `Request.imageObjectKey`. Photo bytes reach a browser only through the photo routes of the API. |
| API | AI provider | HTTPS, JSON | Request: the description and the list of category names, nothing else (US-AI-05). Answer: JSON with category and priority. 3-second limit; after it, keyword rules (D-AI-3). |
| API | Redis | Socket.IO Redis adapter | Not active. Only with more than one API instance. |
| Web app, API | Shared package | TypeScript import at build time | Types, enums, error codes and event names. No network traffic. |

Real-time rooms: a request event goes to `department:<departmentId>` of the request's category and to `managers` (D-RT-2); a guest event goes only to the SSE streams of the request's room. When a manager changes the category (US-AI-02 2.3), the event goes to the old and the new department.

## 4. Names inside the API that other diagrams need

| Thing | Name |
|---|---|
| Real-time events (in `packages/shared`) | `request.created`, `request.updated`, `sla.breached` |
| Event payloads | The request is always identified by the key `id`: `request.created { request }`, `request.updated { id, status, assignedStaffId }`, `sla.breached { id, roomNumber, categoryId }`. On the guest SSE stream, `request.updated` carries only `{ id, status }`: the guest does not need to know which staff member holds the request. |
| Publishing an event | A service passes the whole `Request` to `RealtimeService`, for example `publishRequestUpdated(request, previousDepartmentId)` (method names in [../class/backend-services.puml](../class/backend-services.puml)), never a ready-made payload. `previousDepartmentId` is null except after a category change, when the event also goes to the old department. `RealtimeService` reads `Request.roomId`, and through `PrismaService` the department of `Request.categoryId` and `Room.roomNumber`, to choose the receivers (section 3, "Real-time rooms") and builds the payload above for each kind of receiver. The routing data never leaves the API. |
| Dashboard average with nothing to measure | The API returns the fixed value `"no data"`, never `0` (D-DASH-2; tests `US-DASH-03` 3.2, `US-DASH-06` 6.3). Type in `packages/shared`: `number \| 'no data'`. The Web app shows it in the selected language, never as the raw string. |
| Socket.IO namespace and rooms | `/staff`; `department:<departmentId>`, `managers`. Token in the handshake `auth.accessToken`; a refused handshake gets `connect_error` with the message `UNAUTHENTICATED`. A socket is closed when its access token expires; the client reconnects with its current token. Socket.IO is attached to the Node server that `main.ts` listens on (`http-app.ts`). |
| Guest SSE stream | `GET /g/:qrToken/stream`: named event `request.updated` with data `{ id, status }`, and a `keep-alive` event every 25 s so a proxy does not close an idle stream. No history: the guest app reads the request first, then listens. |
| Access token claims | `sub` (User.id), `role`, `departmentId` |
| Caller types in method signatures | `AuthUser` (the claims above, set on the HTTP request by `JwtAuthGuard`), `Room` (set by `QrTokenGuard`) |
| Response fields | Responses carry the id fields of the entity plus readable keys where needed: category = Category.nameEN, assignee = User.username. The staff view of a request also has `departmentId` (of its category) and `assignedAt` (time of the last claim or reassign in `RequestHistory`, null while nobody holds it); no schema change (Güney, PR #11). |
| Admin lists (Güney, PR #11) | `GET /admin/rooms` `{ rooms: [{ id, roomNumber, isActive, requestCount }] }`; `GET /admin/staff` `{ staff: [{ id, username, role, departmentId, isActive, openRequests }] }`; `GET /admin/categories` `{ categories: [{ id, nameTR, nameEN, departmentId, slaTargetMinutes, isActive, requestCount }] }`; `GET /departments` `{ departments: [{ id, name }] }`. Inactive rows included. |
| Dashboard answers | `GET /dashboard/metrics` has `categoryDistribution` (keyed by nameEN) and `categories: [{ categoryId, nameTR, nameEN, isActive, count }]`, so a deactivated category keeps its names. Each row of `GET /dashboard/staff`: `id` (= `staffId`), `username`, `departmentId`, `isActive`, `completed`, `avgClaimToDoneMinutes`, `avgRating`, `ratingCount`, `openNow` (held now, not filtered). |
| Environment secrets (from deployment.puml) | `QR_SECRET`, `JWT_SECRET`, `DATABASE_URL`, S3 settings of the photo bucket (`S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`; all four or none, required in production) and AI keys |
| Environment settings (not secret) | `PUBLIC_GUEST_BASE_URL`: the address of the guest interface inside every QR code, `https://` in production (D-ADMIN-4); `HOTEL_TIME_ZONE`: IANA time zone of the hotel for dashboard days and hours, default `Europe/Istanbul` (D-DASH-3) |
| Request header for logs | `X-Request-Id` |
| Cross-origin calls (CORS) | The REST routes and the guest SSE stream allow one origin: the origin of `PUBLIC_GUEST_BASE_URL` (`webOrigin()` in `config.ts`), because the guest link and the staff screens are the same SPA on its own Render static site, and `http://localhost:5173` outside production. No credentials (authentication is the `Authorization: Bearer` header). Socket.IO `/staff` sets no CORS: the web app uses the WebSocket transport only, and the handshake is checked by `auth.accessToken`. |
| Security headers on API answers | Every answer, including 404s, errors, CORS preflights and the SSE stream, has `X-Content-Type-Options: nosniff` and `Strict-Transport-Security: max-age=31536000`, and no `X-Powered-By` (`http-app.ts`, both Express apps). From the ZAP baseline scan on staging (D6); set by hand, no package. Browsers ignore HSTS on plain HTTP, so local development is not affected. |

## 5. Design decisions

### 5.1 Source of the time metrics (REPORT.md section 6, item 2)

**Problem.** `Request` has `firstAssignedAt`, `startedAt`, `completedAt` and `cancelledAt`. `RequestHistory` records the same moments. Two copies of one fact can disagree.

**Decision.** `RequestHistory` is the source of truth, and the dashboard computes the time metrics from it. The timestamp columns on `Request` are a copy for reads of a single request (the 24-hour rule D-QR-3, the rating window D-6, the times on the staff screen), so those reads need no join.

**How they stay consistent.**

* One write path: `RequestLifecycleService` is the only class that changes a `Request` status. No other class writes these columns or `RequestHistory`. The single exception is creation: `RequestsService.create` inserts the `Request` in `CREATED` and its first `RequestHistory` record (`oldStatus` null, `newStatus` `CREATED`, `actorType` `GUEST`) in the same transaction. This exception is safe because both records are written once and only together; no timestamp copy exists yet that could drift.
* One transaction: the status update, the timestamp column and the `RequestHistory` record are written in one Prisma transaction. Either both are stored or neither is.
* One clock: the service reads the time once and writes the same value to the column and to `RequestHistory.createdAt`. The time comes from the server, never from the client.
* Write once: `firstAssignedAt` is set only when it is still empty, so a release and a second claim keep the first claim time (US-LC-10 10.2). `startedAt`, `completedAt` and `cancelledAt` can only be set once, because the transition table has no way back to an earlier state after them.
* A consistency test compares, for each request, every column with the matching history record.

**Why not the columns as the source.** The requirements already say the metrics come from the history (US-LC-10 10.2, manager-dashboard.md section 1), and the history also explains *who* did it, which staff performance needs (US-DASH-04 4.2). If the copy ever drifts, it can be rebuilt from the history; the other way round is not possible. The cost is a join in the dashboard queries; an index on `RequestHistory (requestId, newStatus, createdAt)` keeps it within D-DASH-4 (2 seconds for 10,000 requests), which the k6 test checks. The index is listed in [../class/entities.puml](../class/entities.puml), section "Indexes and unique constraints".

### 5.2 SLA breach of a completed request (REPORT.md section 6, item 3)

**Decision.** A request is breached when its resolution time is longer than its own `Request.slaTargetMinutes`. The clock starts at `createdAt` and stops at `DONE`:

* Open request (`CREATED`, `ASSIGNED`, `IN_PROGRESS`): breached when `now - createdAt > slaTargetMinutes` (US-LC-11, unchanged).
* Completed request (`DONE` or `RATED`): breached when `completedAt - createdAt > slaTargetMinutes`. `RATED` counts like `DONE`, because it reached `DONE` first.
* Cancelled request: never breached and not counted in the breach rate (manager-dashboard.md section 1).
* Strictly greater: 31 minutes against a 30-minute target is a breach, exactly 30 minutes is not.

**Why.** It is the same rule as for open requests, only with a clock that stops. A request that was late while open stays late after it is completed, so the dashboard rate and the live alert never disagree. The target is the one stored on the request when it was created (D-ADMIN-3).

**Rejected alternative: "breached if an alert was sent" (`slaAlertedAt` is set).** The alert may come up to 60 seconds late (D-RT-3), and only while the periodic check is running. A request completed at minute 30:30 would then count as on time, and the metric would depend on whether the server was up. The rule above uses only stored times, so the same data always gives the same result.

**Where.** One method, `SlaService.isBreached(request, now)`. It reads `Request.completedAt`, the copy of the `DONE` record in `RequestHistory`; section 5.1 keeps the two equal. It is used by `GET /requests/:id` (US-LC-11), by the periodic check that sends `sla.breached` (US-RT-06) and by `DashboardService` (US-DASH-05). The periodic check runs every 30 seconds, which meets the 60-second limit of D-RT-3.

These two rules belong in backend-request-lifecycle.md (analysis report, open item 4). They are written here because this deliverable must not change `docs/requirements/`; Güney decides when they move there.

### 5.3 Smaller decisions used in the sequence diagrams

* **Refresh token storage (D-AUTH-2).** The refresh token is a signed JWT with a 7-day lifetime. The server stores only its SHA-256 hash in `RefreshToken.tokenHash`. Not Argon2id: a refresh token is long and random, so a fast hash is safe, and the server must find the row by its hash (a salted hash cannot be looked up). Passwords are short and chosen by people, so they need the slow, salted Argon2id.
* **Refresh does not rotate.** `POST /auth/refresh` returns only a new access token (US-AUTH-02 2.1). Rotating the refresh token on every use is safer but not asked for by any story; it can be added later without changing the routes.
* **Log out needs a valid access token** (as the test `US-AUTH-03` calls it) and the refresh token in the body. It sets `RefreshToken.revokedAt`. Logging out an unknown or already revoked token still returns 200, so the client can always finish a log out.
* **Refresh checks the account.** A refresh for a deactivated account returns 401 (US-ADMIN-02 2.4). Deactivating an account also revokes its refresh tokens.
* **Same work for an unknown username.** When the username does not exist, `AuthService` still runs an Argon2id verify against a fixed hash, so the response time does not reveal which usernames exist (US-AUTH-01 1.2).
* **Only staff claim.** Claim, release, start and complete are STAFF routes: the owner of a request is the person who does the work. The transition table's "manager assigns" (`CREATED -> ASSIGNED`) uses `POST /requests/:id/reassign` with a `staffId`, the same route that moves an `ASSIGNED` request to another staff member (US-LC-05). A manager never becomes the owner.
* **Photos pass through the API.** The photo routes check the login or the room token and then stream the object from the photo bucket. No public or pre-signed link leaves the API (D-FORM-2).
* **Initial values of a new request.** `RequestsService.create` inserts `status` `CREATED`, `assignedStaffId` null (US-LC-01 1.1), `priority` `NORMAL` and `triageSource` `NONE`, `slaTargetMinutes` copied from `Category.slaTargetMinutes` (D-ADMIN-3) and `createdAt` from the server clock. These are the values of the case where no suggestion is found (US-AI-04 4.2); the included triage step then overwrites `priority` and the suggestion fields (D-AI-2). So a request is complete and valid even when triage fails.
* **The idempotency key belongs to the room.** The guest interface sends a random key with each form, in the JSON field `clientRequestId` (as the test `US-FORM-04` sends it); the API stores it in `Request.idempotencyKey`. The key is unique per room, `UNIQUE (roomId, idempotencyKey)`. A key that is unique across the whole table would let a guest who sends another room's key receive that room's request, which D-QR-1 forbids. A form without a key is not checked for duplicates.
* **One insert decides whether the request is new.** `RequestsService.create(room, form, photo, idempotencyKey)` returns `{ request, created: Boolean }`. It runs one `INSERT ... ON CONFLICT (roomId, idempotencyKey) DO NOTHING RETURNING`. When a row comes back, the request is new: `created` is true. When no row comes back, the key was already used in this room: the service reads the existing `Request` by `(roomId, idempotencyKey)` and returns it with `created` false. There is no separate lookup method and no read decides whether the request is new, so two submissions that race are handled by the same statement and need no rollback. A form without a key always inserts, because PostgreSQL treats each null as distinct.
* **The photo is stored before the request.** When the form has a photo, RequestsService first reads Request by (roomId, idempotencyKey). If it exists, it returns it with created false and uploads nothing. Otherwise it calls StorageService.putPhoto; if the photo bucket fails, the guest gets HTTP 503 and nothing is saved. Then the insert above runs with imageObjectKey in the same row. The read only avoids a needless upload; the insert still decides, so in the rare case of two submissions at the same moment the request is still created once, and only the second photo stays unused in the bucket.
* **A duplicate submission returns 200 with the existing request.** `GuestRequestsController` sends HTTP 201 when `created` is true and HTTP 200 when it is false, both with the `Request` (US-FORM-04 4.2). Not 201 for a duplicate, because nothing was created by this call. Not 409, because the first submission succeeded, and the guest who tapped twice must be taken to the status view, not shown an error.
* **The SLA timer needs no new package.** `SlaService` starts a timer when the module starts. A scheduling package can replace it later, with team approval.

## 6. Packages the code will need

No package is added in this phase. When the code starts, these come from the charter stack and need the team's approval: `@nestjs/jwt`, `argon2`, `@nestjs/websockets`, `@nestjs/platform-socket.io`, `@prisma/client`, an S3 client for the photo bucket, and a QR code and PDF library for US-ADMIN-04.
