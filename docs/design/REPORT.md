# Software Design Report

| | |
|---|---|
| Course | CMPE 331 Software Engineering Concepts, Fall 2026-2027 |
| Project | QRest |
| Team | Güney Tepeli, Nisanur Kaptan, Nehir Artut, Azra Bilgili, Zeynep Nil Aksoylu, Abed Bikbachi |
| Repository | https://github.com/Guney-Tepeli/QRest |
| Branch | `design_work` |
| Date | 11.11.2026 |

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

_To be completed from `arch/components.md` and `arch/architecture.puml` (Nisanur)._

### 2.2 Deployment

The deployment diagram shows where each part runs and how a change reaches it. Source: [`arch/deployment.puml`](arch/deployment.puml).

![Deployment diagram](arch/deployment.png)

* **Two front ends, one static site.** The guest interface and the staff, manager and admin screens are one React single-page application (`apps/web`) served as static files by Cloudflare Pages. The guest part opens at `/g/:qrToken`, the rest after login.
* **One backend.** The NestJS application (`apps/api`) runs as one Docker container on Fly.io and serves three interfaces: REST for every action, Socket.IO for the staff screens and Server-Sent Events for the guest status view (backend-realtime.md, section 1).
* **Data.** PostgreSQL on Neon through Prisma; photos in a private Cloudflare R2 bucket; the AI provider is called over HTTPS with a 3-second limit (D-AI-3).
* **Two environments.** Staging and production have the same image and separate databases and secrets (US-CICD-05). A merge to `main` deploys staging, a version tag deploys production, and a deployment counts only after `/health` answers (D-CICD-2, D-CICD-3).
* **Redis is prepared, not active.** One backend instance needs no shared pub/sub; the Socket.IO Redis adapter is used only if the backend is scaled out (charter, Out-of-Scope).

## 3. Class diagrams

_To be completed from `class/entities.puml` (Zeynep) and `class/backend-services.puml` (Nisanur)._

## 4. Sequence diagrams

The assignment asks for sequence diagrams for at least 30 % of the use cases. QRest has 21 use cases, so at least 7; this report has 9 (43 %). Each one shows the same flow as the behavioral model of its use case, split across the components of section 2.

| Use case | Sequence diagram | Behavioral model | Owner |
|---|---|---|---|
| Log in and log out | `log-in-and-out.puml` | (omitted in analysis) | Nisanur |
| Open the guest interface with the room QR code | `open-guest-interface.puml` | `open-guest-interface.puml` | Nehir |
| Create a request | `create-request.puml` | `create-request.puml` | Nehir |
| Follow the request status live | `follow-request-status.puml` | `follow-request-status.puml` | Nehir |
| Claim or release a request | `claim-or-release-request.puml` | `claim-or-release-request.puml` | Azra |
| See the live request queue | `see-request-queue.puml` | `see-request-queue.puml` | Azra |
| See the dashboard | `see-dashboard.puml` | `see-dashboard.puml` | Azra |
| Suggest category, priority and assignee | `suggest-triage.puml` | `suggest-triage.puml` | Abed |
| Receive SLA alerts | `receive-sla-alerts.puml` | `receive-sla-alerts.puml` | Abed |

_Images to be added when the diagrams are pushed._

## 5. Design decisions for the non-functional requirements

The non-functional requirements of QRest are stated as design decisions and scenarios in the requirement documents (for example D-RT-1 for delivery time, D-AUTH-1 for token lifetimes). The table for each quality says which design decision meets it, where it lives in the architecture, and which tool enforces or measures it. Tools marked "planned" are set up together with the code.

### 5.1 Security

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Staff, managers and admins log in; roles limit access (US-AUTH-01, US-AUTH-04) | Short-lived JWT access token (15 min) and refresh token (7 days); a guard checks the role on every endpoint (D-AUTH-1) | Auth module, role guard on every controller | Jest and Supertest tests per endpoint (`tests/functional/US-AUTH-*`) |
| Logging out works on a shared device (US-AUTH-03) | Refresh tokens are stored as hashes and revoked on the server (D-AUTH-2) | `RefreshToken` table with `revokedAt` | `US-AUTH-03` test |
| A database leak does not expose passwords (US-AUTH-05) | Passwords stored only as Argon2id hashes; no response contains a password field | Auth module | `US-AUTH-05` test; security test in `tests/nonfunctional/security.test.js` |
| A guest acts only for the own room (US-QR-01, US-QR-02) | Room token signed with HMAC; the room is read only from the token, never from the request body (D-QR-1, D-QR-2) | QR access guard in front of every `/g/:qrToken` route | `US-QR-*` tests |
| The next guest cannot read the previous guest's requests (D-QR-3) | Finished requests are hidden from guests after 24 hours, using the status history | Guest read endpoints | `US-QR-02` scenario 2.3 test |
| Secrets never leave the server (US-QR-04, US-CICD-05) | Keys are environment variables injected from GitHub Secrets and Fly.io secrets; the application refuses to start without them in production | Deployment, application start-up | Secret scan in the pipeline (planned); `US-CICD-05` test |
| Known vulnerabilities are found early | Static analysis on every pull request | GitHub Actions | CodeQL (charter); SonarQube and penetration tests in the testing phase |

### 5.2 Privacy

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Only the minimum leaves the hotel (US-AI-05) | The AI provider receives the description and the category names only; no room number, photo or person identifier | Triage module | `US-AI-05` test |
| Photos are private (D-FORM-2) | Photos are stored in a private bucket and served only through an endpoint that checks the staff login or the room token | R2 bucket, photo endpoint | `US-FORM-03` scenario 3.4 test |
| Logs contain no credentials (D-CICD-5) | Structured JSON logs; paths with a QR token are logged as `/g/:qrToken`; passwords and tokens are never logged | Logging middleware | `US-CICD-04` scenario 4.3 test |

### 5.3 Performance

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| A status change reaches connected staff within 2 s, with 50 clients (D-RT-1) | Events are sent only to the Socket.IO room of the request's department and to the managers' room, not to every client; guests get one SSE stream per room | Real-time gateway | k6 script `tests/load/realtime-latency.k6.js` |
| The dashboard answers within 2 s for 10,000 requests (D-DASH-4) | Metrics are computed in PostgreSQL with indexes on creation time, category and status, not in application code | Dashboard module, Prisma migrations | k6 script `tests/load/dashboard.k6.js` |
| The guest gets a confirmation within 5 s whatever the AI does (US-AI-04, 4.3) | The AI call has a 3-second limit; after it, keyword rules take over (D-AI-3) | Triage module | k6 script `tests/load/request-create.k6.js`; `US-AI-04` test |

### 5.4 Reliability

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Two staff members cannot own the same request (US-LC-02, 2.3) | A claim is a conditional update ("only if the status is still CREATED") in one transaction; the second claim gets HTTP 409 | Requests service | Reliability test in `tests/nonfunctional/reliability.test.js` |
| Tapping submit twice creates one request (US-FORM-04, 4.2) | Each submission carries an idempotency key stored with a unique constraint | Requests service, `Request.idempotencyKey` | Reliability test |
| No request is lost when a staff screen reconnects (US-RT-03) | On reconnect the client fetches the missed requests over REST; events only announce changes, they do not carry rules (D-RT-4) | Real-time gateway, staff screen | `US-RT-03` tests (planned, see analysis report) |
| A request goes through when the AI service is down (US-AI-04) | Keyword rules as a fallback; the request is created with source `RULES` or `NONE` | Triage module | `US-AI-04` tests |
| An unhealthy version does not replace a healthy one (D-CICD-3) | A deployment counts only after `GET /health` answers `ok` | Pipeline, Fly.io health check | `US-CICD-02`, `US-CICD-03` tests |

### 5.5 Availability and deployment

| Requirement | Design decision | Where | Tool |
|---|---|---|---|
| Every merge is tested and deployed (charter) | A pull request runs the tests; a merge to `main` deploys staging; a version tag deploys production (D-CICD-2) | Pipeline | GitHub Actions, Docker, Fly.io, Cloudflare Pages |
| Tests that fail by design do not block, regressions do (D-CICD-1) | The pipeline keeps a committed list of expected failures; a listed test that passes must be removed from it | Pipeline | GitHub Actions (planned) |
| Always-free services (charter, D-CICD-6) | One backend instance per environment; no step needs a paid feature | Deployment | Free tiers of Fly.io, Neon, Cloudflare, Upstash |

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
| The system says whether it works (US-CICD-03) | `GET /health` with status, version and database check | Health endpoint | `US-CICD-03` tests; Fly.io health check |

### 5.8 Testing-phase tools (Abed)

These tools are added when the testing phase starts; they run in the pipeline next to the tests that already exist.

| Area | Tool | What it checks |
|---|---|---|
| Unit and integration | Jest + Supertest | one test file per user story (`tests/functional/`) |
| Coverage gate | Jest coverage (c8) | a minimum line and branch coverage on each pull request |
| Load and latency | k6 | D-RT-1 (2 s, 50 clients), D-DASH-4 (2 s, 10k), US-AI-04 (5 s) in `tests/load/` |
| End-to-end and accessibility | Playwright + axe-core | guest and staff flows; WCAG AA (US-A11Y-05) |
| Static code quality | SonarQube | code smells, duplication, coverage and security hotspots, as a pull-request gate |
| Static security (SAST) | CodeQL (charter) | known vulnerability patterns on every pull request |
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
| 3 | Analysis report, open item 4: definition of an SLA breach for a completed request. | Decided: breached when `completedAt - createdAt > slaTargetMinutes`; cancelled requests are never breached ([arch/components.md](arch/components.md), section 5.2). To be moved to backend-request-lifecycle.md when Güney decides. |
| 4 | The charter leaves the AI provider to this report. | Decided (Abed): Google Gemini on the free tier, model `gemini-3.8-flash`. Reason, privacy trade-off and model status in section 6.1. |

### 6.1 AI provider (open item 4, Abed)

**Decision.** The AI provider is Google Gemini, called over its HTTPS JSON API on the free tier (a Google AI Studio key). The model is `gemini-3.8-flash`. In the diagrams the participant stays "AI provider" (components.md); only the `LlmClient` configuration names the model.

**Why Gemini Flash.**

* **Always-free (charter, D-CICD-6).** The free tier needs no credit card, and its rate limits are enough for one demo hotel. When a limit or the 3-second deadline is hit, the keyword-rules fallback takes over (`triageSource` = `RULES` or `NONE`, D-AI-3), so a free-tier limit never fails a request.
* **Structured output.** Gemini can return a response that follows a JSON schema, which matches `LlmClient.parseModelAnswer` and the "HTTPS JSON API with structured output" in components.md: the model answers `{ category, priority }` directly.
* **Turkish and English (US-AI-01).** Gemini handles both, which triage needs (for example "Banyoyu su bastı" -> technical, HIGH).
* **Low latency.** A Flash model fits the 3-second limit (D-AI-3); a heavier model would push more requests onto the fallback.

**Privacy trade-off (read with section 5.2).** On the **free** tier, Google may use the content we send to provide and improve its products, and human reviewers may read it. We send only the description and the category names, never the room, the photo or any identifier (US-AI-05); but a guest writes the description freely and may type a name or another personal detail into it. So on the free tier a small amount of guest free-text leaves the hotel under terms that allow training. This is accepted for the student demo. For a real deployment the fix is the **paid** tier, where Gemini does not use prompts or responses to improve Google's products; the code and the interface do not change, only the billing and the key. This keeps section 6.1 consistent with the privacy rule in section 5.2.

**Model status (checked November 2026).** `gemini-2.0-flash` was **not** chosen: it was retired on 1 June 2026 and calls to it now fail on every tier. `gemini-3.8-flash` is the current stable free Flash model (with `gemini-3.6-flash` as the stable previous generation, also free). Model names change often, so the exact model lives in one place, the `LlmClient` configuration, and is checked again when the code is written.

## 7. Use of AI

_To be completed at the end of the phase, in the same form as the previous reports: who decided, what the agent did, what was corrected._
