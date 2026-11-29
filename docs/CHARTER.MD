# Project Charter: QRest

## 1. Project Purpose and Objectives
QRest is a web application for hotel service requests. A guest scans the QR code in their room and creates a request (towels, cleaning, technical issue, room service) in the browser, with no app installation and no login. The request appears in real time on the screen of the responsible staff (housekeeping, technical service or room service), and the guest follows its status live. The system measures response and resolution times, collects a guest rating after each request, and shows these metrics to the hotel manager on a dashboard. An AI component analyzes the guest's free-text description to suggest the category, priority and assignee, so urgent requests reach the right team faster.

## 2. Stakeholders & Roles
* **Product Owner:**(Nisanur Kaptan)
* **Software Engineering Team:**
    *(Güney Tepeli) : Project Manager & DevOps Engineer — GitHub Projects board, sprint and task tracking, CI/CD pipelines, Docker and cloud infrastructure (Render, Neon, Tigris)
    *  (Nisanur Kaptan) : Backend Developer (Core & Real-Time API) & Team Contact — NestJS architecture, REST APIs, Socket.IO and SSE real-time layer, JWT and HMAC security layer, communication with the instructor and TAs
    *(Nehir Artut) : Frontend Developer 1 (Guest App) — QR guest interface (`/g/:qrToken`), mobile UX, internationalization (i18n)
    *(Azra Bilgili) : Frontend Developer 2 (Staff & Admin Dashboard) — live staff request queue (`/staff`), sound and vibration alerts, admin analytics dashboard (`/admin`)
    *(Zeynep Nil Aksoylu) : Database & Analytics Specialist — PostgreSQL/Prisma data model and ERD, migration chain, SQL indexing, dashboard metric queries, seed data
    *(Abed Bikbachi) : AI & QA/Testing Engineer — LLM integration for automatic request categorization and prioritization, Playwright E2E and k6 load tests, demo management

    *Change on 2026-11-22 (decision of Güney Tepeli): the team contact is Nisanur Kaptan; it was Nehir Artut until then.*
* **GH Repo/Project URL:** https://github.com/Guney-Tepeli/QRest

## 3. Project Scope
### Project domain
Hospitality. Possible customers are small and medium-sized hotels where guest requests still go through a busy reception desk, phone calls and paper notes. Key users are hotel guests, operational staff (housekeeping, technical service, room service), hotel managers and system administrators.

### In-Scope
* **Target sector and user base:** The product serves the hospitality sector, specifically small and medium-sized independent hotels (roughly 20 to 200 rooms) that have no digital guest request system. The system is built for four user groups: hotel guests (domestic and foreign, of all ages and technical skill levels) who create requests from their phones; operational staff (housekeeping, technical service, room service) who handle requests on a shared screen or mobile device; hotel managers who monitor service quality and staff performance; and system administrators who manage rooms, staff accounts and categories.
    * **Sector problem:** In many hotels, guest requests are passed by phone to the reception desk and then forwarded to staff verbally or on paper. Requests get lost during shift changes, guests do not know whether their request was received, and managers have no data on how fast the hotel responds. QRest replaces this chain with a single digital flow that is recorded from start to finish.
    * **Hotel guests:** Need to make a request in seconds, in their own language, without calling reception or installing an app. They want to know that the request was received and when it will be handled.
    * **Operational staff:** Need a simple, clear list of the requests that belong to their department, with an alert when a new one arrives. Many staff members are not technical users, so the interface must work with minimal training.
    * **Hotel managers:** Need measurable data on service quality (response times, SLA violations, guest satisfaction, staff workload) to plan shifts and improve service.
    * **System administrators:** Need to set up the hotel in the system (rooms, departments, staff accounts, categories) and print QR codes without technical help from the development team.
    * **Expected benefit for the hotel:** Faster response to guest requests, fewer lost requests, higher guest satisfaction scores, and data-driven decisions about staffing instead of guesswork.
* **QR-based guest access:** Scanning the room's QR code opens the guest interface for that room directly. The link contains an HMAC-signed, room-specific token, so changing the room number in the URL invalidates the signature and the request is rejected. Guests do not create an account or log in.
* **Guest request flow:** The guest selects a category, writes a description, optionally attaches a photo of the issue, submits the request and follows its status live.
* **Request lifecycle management:** A state machine defines the allowed request states (CREATED, ASSIGNED, IN_PROGRESS, DONE, RATED, CANCELLED) and transitions, for example a completed request cannot return to CREATED. Every status change is stored as a history record, and all time metrics are calculated from this history.
* **Real-time staff request queue:** New requests appear on the staff screen without a page refresh. Each role receives only its own requests (e.g. housekeeping does not see technical issues). Staff members claim and complete requests; after a lost connection, missed requests are fetched again on reconnection.
* **Authentication and role-based authorization:** Staff, managers and admins log in, and each role can access only its permitted pages and endpoints. For example, a housekeeping account that opens the admin page receives HTTP 403.
* **Guest rating:** After a request is completed, the guest gives a 1–5 rating and an optional comment.
* **Manager dashboard:** The manager sees first response time, resolution time, category distribution, peak hours, staff performance and average satisfaction, with filters by date range, category and staff member.
* **Priority and SLA tracking:** Each category has a target resolution time (SLA), for example 30 minutes for technical issues. When a request exceeds its target, the manager receives an alert.
* **AI-assisted request triage:** The AI component reads the guest's free-text description (e.g. "the bathroom is flooding") and suggests a category (technical issue) and a priority (high). It also suggests an assignee based on the category and the current workload of the staff.
* **Hotel administration:** Admins manage rooms, staff accounts and request categories, and generate room QR codes as PNG or PDF for printing.
* **Turkish and English interface, accessibility:** Foreign guests can use the interface in English. Screens stay clear for non-technical staff: high contrast, labeled buttons instead of icon-only buttons, screen reader support.
* **CI/CD and deployment:** Every merge to `main` runs the tests automatically and deploys the application. Separate staging and production environments run on always-free cloud services, with health checks and structured logging.

### Out-of-Scope
* **Multi-hotel tenant isolation and hotel chain management:** Fully separating the data of several hotels in one system requires significant architectural work. The system and the demo cover a single hotel.
* **Integration with hotel property management systems (PMS):** Connecting to reservation and check-in software such as Opera requires vendor API access and more time than the project schedule allows.
* **Guest accounts, guest login and short-lived guest session tokens:** A guest login would break the core promise of "no app, no login". Room-based QR tokens without expiry are a deliberate trade-off in favor of guest experience; short-lived session tokens are left for a production version.
* **Native iOS and Android applications:** The product is web-based so that guests do not need to install anything. A store application would contradict this goal.
* **Payment and billing for room service orders:** Payments bring payment provider integration, extra security requirements and legal obligations. The project focuses on service request tracking, not sales.
* **Horizontal scaling to multiple backend instances:** The backend runs as a single instance. The Redis pub/sub adapter is prepared for scaling but not activated, to avoid complexity the project does not need.

## 4. Technology Stack

### Backend Stack
* Node.js + NestJS + TypeScript (REST API, OpenAPI/Swagger documentation)
* PostgreSQL (Neon free tier) + Prisma ORM
* Socket.IO for staff real-time updates, Server-Sent Events (SSE) for guest status updates
* JWT (access and refresh tokens) + Argon2id password hashing, HMAC-signed QR tokens, NestJS RolesGuard
* Upstash Redis (pub/sub, only if multiple instances are needed)
* Tigris, S3-compatible object storage (issue photo storage)
    *Change on 2026-11-23 (decision of Güney Tepeli): photos are stored on Tigris instead of Cloudflare R2, because R2 needs a subscription with a payment method and Tigris's free allowance does not.*
    *Change on 2026-11-25 (decision of Güney Tepeli): the web app is served by Render static sites instead of Cloudflare Pages, because `*.pages.dev` did not open on some home and mobile networks in Turkey, while Render's domain did (Design Report, decision 11).*
* Render (backend hosting, free web service), Docker and docker-compose (local development)
    *Change on 2026-11-23 (decision of Güney Tepeli): the backend runs on Render instead of Fly.io, because new Fly.io accounts have no free tier and this charter requires always-free services.*
* pnpm workspace monorepo (apps/api, apps/web, packages/shared)
* GitHub Actions (CI/CD), CodeQL (security scanning)
* Jest + Supertest (unit and integration tests), k6 (load testing)

### Frontend Stack
* React 18 + TypeScript + Vite (single-page application)
* Tailwind CSS
* TanStack Query
* Socket.IO client and EventSource (SSE)
* Render static sites (static hosting; Cloudflare Pages until 2026-11-25)
* Vitest + React Testing Library (component tests), Playwright (end-to-end tests)

### AI Stack
* LLM API with structured JSON output for request classification (category and priority); the provider will be selected in the Software Design Report, with a free-tier option preferred to stay within the always-free requirement
* Prompt templates and a labeled evaluation set of sample guest requests (Turkish and English) to measure classification accuracy
* Rule-based keyword classifier as a fallback when the LLM API is unavailable or the quota is exceeded
* Assignee suggestion logic that combines the AI category result with staff role and current workload

#### AI Agents in the Development Process
In addition to the AI feature inside the product, the team uses AI coding agents (e.g. Claude Code) as assistants during development. The agent supports the team; it does not make final decisions. The workflow is:
* **Where AI is used:** Architecture and module design (NestJS module boundaries, request state machine, real-time layer), database schema drafts (Prisma models and indexes), prompt design for the request classifier, test case generation (unit, integration and E2E scenarios), code review, debugging, and document drafting (requirements, design and test reports).
* **Propose, compare, choose:** For each design problem, the agent proposes several alternative structures and explains the trade-offs of each (e.g. Socket.IO vs. SSE vs. polling for live updates). The team discusses the options, selects the most suitable one for the project's requirements and constraints, and records the reason for the decision.
* **Implementation with the chosen structure:** After the decision, the agent helps implement the selected approach in small, reviewable steps. It does not add new dependencies or change the architecture without team approval.
* **Human review and verification:** Every AI-generated change goes through a pull request, is reviewed by at least one team member, and must pass the automated tests and CI checks before it is merged. The team member who merges the code is responsible for it and must be able to explain it.
* **Transparency:** Significant AI-assisted decisions are noted in the related design documents, so the reasoning behind the architecture stays visible to the whole team and to the instructors.

## 5. Project Milestones
| Deliverable                       | Deadline          |
|---                                |---                |
| Project Charter                   | 02.10.2026 23:59  |
| Requirements Definition Report    | 11.10.2026 23:59  |
| Requirement Analysis Report       | 18.10.2026 23:59  |
| Software Design Report            | 15.11.2026 23:59  |
| Software Testing Report           | 22.11.2026 23:59  |
| Codebase                          | 30.11.2026 23:59  |
| Presentation                      | TBA (see sched.)  |
