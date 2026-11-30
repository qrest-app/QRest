# QRest: rules for people and AI agents

Read this file before changing anything in this repository. It applies to every
team member and to every AI coding agent (Claude Code or other) working for one.
If a rule here and a message in chat disagree, this file wins until Güney
changes it.

QRest is a web application for hotel service requests: a guest scans the QR code
in the room and creates a request in the browser, with no app and no login; staff
see it in real time; managers see a dashboard. The full description is in
[docs/CHARTER.MD](docs/CHARTER.MD). The instructor's review and checklist for the
rest of the project is Issue #15.

## 1. Team, roles and current tasks

Güney makes every general decision (packages, rules, design changes, merge
order). Do not ask the group for approval; ask Güney.

| Person | Role (charter) | Owns (WBS, docs/plan/wbs.md) |
|---|---|---|
| Güney Tepeli | Project manager, DevOps | 5.1 skeleton and CI, 7.1 deployment, this file |
| Nisanur Kaptan | Backend (core and real-time API), team contact | 5.3 backend core, admin and dashboard backend, 5.4 real-time; tracks Issue #15 and ticks its boxes |
| Zeynep Nil Aksoylu | Database and analytics | 5.2 Prisma schema, migrations, seed |
| Nehir Artut | Frontend (guest app) | 5.5 guest app (`apps/web/src/guest/`) |
| Azra Bilgili | Frontend (staff and admin dashboard) | 5.6 staff, manager and admin screens (`apps/web/src/staff/`) |
| Abed Bikbachi | AI, QA and testing | 5.7 AI triage, all tests (`tests/`), 6.1 to 6.4 test runs |

### Done (code phase, steps 1 to 6)

Every member's merged work, by area. The full list is the merged pull requests on GitHub.

- Skeleton, CI (tests with the expected-failures list, gitleaks, Semgrep): Güney.
- Code merged into `main`, versioning and tag `v0.3.0`, merged branches deleted: Güney.
- Schema, migration, seed: Zeynep (PR #8).
- Backend core, admin, dashboard and real-time: Nisanur (PR #13).
- Guest app against mocks: Nehir (PR #12).
- Staff, manager and admin screens against mocks: Azra (PR #11).
- Test fixtures and per-test isolation: Abed (PR #9). AI triage: Abed (PR #10). Test field names: Abed (PR #14).
- Web app on the real API and real-time: Nehir (PR #40), Azra (PR #41).
- Staging on Render, Neon and Tigris, with the deploy jobs in CI: Güney (PR #39, PR #57).
  Photo storage on any S3-compatible service: Nisanur (PR #51, PR #61).
- AI triage on Groq: Abed (PR #37); keyword fallback with the English category names (PR #75).
- Seed modes for staging and production, 10,000 requests for the dashboard: Zeynep (PR #45, PR #46, PR #64).
- Security headers from the ZAP scan: Nisanur (PR #63). Unit tests for D1: Abed (PR #66).
- AI pipeline document (E3): Güney (PR #65). P1 walkthrough: Nehir and Azra (PR #67, #71, #74, #78).
- API fixes and documents: Nisanur, CORS (PR #23), triage stored on create (PR #30), QR PDF as
  vectors (PR #53), dashboard filter errors (PR #55); README architecture and API (PR #24), API
  documents on main (PR #77), dashboard diagram (PR #54).
- Web fixes: Nehir, SonarQube findings (PR #69), photo control (PR #72); Azra, SonarQube finding
  (PR #60), notices follow the language switch (PR #76).
- Tests: Abed, acceptance suite written first (PR #2), test fixes (PR #29, #34), coverage in CI (PR #31);
  Zeynep, security and database tests (PR #22, #47).
- Software Testing Report sections: Abed (PR #28, #32, #33), Nisanur 9.1 (PR #50), Zeynep 9.2
  (PR #49), Azra 9.4 (PR #43); the report itself is #62, approved by Yeşim and merged, its PDF on
  learn.bilgi (Güney, 2026-11-29).
- After #62: k6 and ZAP preparation and the report refresh, Abed (PR #44); report numbers, Zeynep
  (PR #84); SonarQube at 05d9454 on behalf of Abed, header, coverage and the last consistency
  fixes, Güney (PR #85 to #88).
- Version 1.0.0 (PR #79), production on Render, Neon and Tigris, tag and release `v1.0.0`
  (2026-11-28): Güney. C1 and C3 ticked in Issue #15 with evidence: Nisanur (2026-11-28).
- SonarQube in CI (PR #36), issue forms (PR #52), branch protection in the README (PR #70): Güney.
- Photo bucket name in the create-request diagram: Nehir (PR #81).
- P1 rehearsal on staging, timed 4:37: Nehir and Azra (2026-11-28); rehearsal checklists in
  `guest-walkthrough.md`: Nehir and Azra (PR #82).

### Rule for every task: meet all of the instructor's requirements

Every task must meet **all** of the instructor's requirements that touch it, not
only the open ones. That means every item of the checklist in Issue #15, whether
it is ticked, marked "Partial" or marked "Missing" (a ticked item must stay true,
and the instructor's note next to it must be answered, for example "one member
has very few commits"), the points of the final presentation, and the course
requirements in the charter and the reports.

- Each task names the Issue #15 items it touches (the IDs in the table below)
  and the evidence it produces (file, PR or commit).
- A task is done only when those items can be shown with that evidence. The pull
  request links `#15` and lists the item IDs.
- No item may be left without an owner. If a task would break an item that is
  already met (for example a secret in the code, a diagram that no longer
  matches the code, a change without a pull request), it is not done.

### Instructor's requirements (Issue #15) and who keeps each one

| ID | Requirement | Review | Owner | What is required |
|---|---|---|---|---|
| A1 | Project charter | ticked | Güney | Charter stays current; changes are dated in it |
| A2 | Team of 6, all contributing | ticked, "one member has very few commits" | everyone | Each person commits and opens PRs for their own work under their own linked GitHub account; Zeynep's work is in her own PRs |
| B1 | Web app with backend and frontend | ticked | Nehir, Azra, Nisanur | The web app runs against the real API, not only against mocks |
| B2 | Service-based design, APIs | ticked | Nisanur | API documented (README); routes match components.md |
| B3 | Database | ticked | Zeynep | Every schema change is a migration; schema matches the diagrams |
| B4 | Cloud hosting | missing | Güney | Staging and production running (Render, Neon, Tigris) |
| B5 | Authentication and authorization | ticked | Nisanur, Abed | Auth and role tests green |
| B6 | No committed secrets | ticked | everyone | Secrets only in Render and GitHub secrets; gitleaks green |
| C1 | Deployment pipeline | partial | Güney | CI plus deploy jobs: staging on merge, production on a tag |
| C2 | Explicit branching approach | partial, answered | everyone | README rules followed: branch, PR, review, no direct push to main |
| C3 | Versioning approach | partial, answered | Güney | A tag and release for each delivered milestone |
| C4 | Pull requests used | partial, answered | everyone | Every change reaches main through a PR |
| C5 | Code reviews | partial, answered | everyone | Every PR has a review with comments before merge |
| C6 | Deliverables via PRs | partial, answered | everyone | Reports and code are delivered through PRs |
| C7 | Clean repo for submission | partial | Güney | Before the zip: merged branches deleted, no stray files |
| C8 | README | partial | Nisanur, Güney | Architecture and API (Nisanur); live link and deployment (Güney) |
| D1 | Unit tests related to requirements | open | Abed, module owners | Unit tests named after the user stories they check |
| D2 | Code coverage | open | Abed | Coverage report in CI, kept as an artifact |
| D3 | Performance tests | open | Abed | k6 against staging (D-RT-1, D-DASH-4, US-AI-04 limits) |
| D4 | Security tests | open | Zeynep, Abed | Security and database tests; Semgrep and gitleaks results |
| D5 | SonarQube | open | Abed, Güney | Decided 2026-11-22: SonarQube Community Edition in the CI `coverage` job (PR #36), report as the `sonarqube-report` artifact; results in REPORT.md section 8 |
| D6 | Penetration tests | open | Abed | A pentest (for example OWASP ZAP) against staging, findings recorded |
| D7 | Software Testing Report | open | Abed, everyone | `docs/testing/REPORT.md`; each owner writes the part for their module |
| D8 | TDD evidence | open | Abed | Tests written before code (PR #2) and the expected-failures history |
| E1 | AI tooling in the repo | missing, answered | Güney | This file, kept current |
| E2 | AI beyond autocomplete | partial | everyone | Each PR says how the agent was used (design, code, tests, review) |
| E3 | AI pipeline documented | partial | Güney | A document of the AI workflow with examples from the PRs |
| E4 | AI contribution traceable | ticked | everyone | AI attribution lines or a PR note on every AI-assisted change |
| E5 | Serious AI mistakes caught | ticked | everyone | Each AI mistake a person caught is noted in the PR |
| F1 | Diagrams in PlantUML or Mermaid | ticked | everyone | A change in code updates its diagram in the same PR |
| F2 | Reports are Markdown in the repo | ticked | everyone | All reports in `docs/` |
| F3 | Artifact traceability | ticked | everyone | Story IDs (US-*) and decision IDs (D-*) in code, tests and PRs |
| G1 | Code zip on learn.bilgi | open | Güney | Zip of the final tag of main |
| P1 | Presentation: walkthrough of use cases | — | Nehir, Azra | Demo on the deployed app |
| P2 | Presentation: project workflow | — | Güney | Branches, PRs, reviews, CI, AI workflow |
| P3 | Presentation: architecture and design decisions | — | Nisanur, Zeynep | Modules, real-time, data model, key decisions |
| P4 | Presentation: functional and non-functional tests | — | Abed, Zeynep | Results of D1 to D8 |
| P5 | Presentation: smooth delivery | — | everyone | A rehearsal before the presentation |

### Plan of the code phase and current tasks

The full task message for each person is in [docs/ai/team-messages.md](docs/ai/team-messages.md).
Both files are changed on the branch `ai-usage` and reach `main` only through a pull request.

Same number = in parallel. The software testing artifacts (D) are due 2026-11-29.
The IDs in brackets are the requirements each task must meet.

1. Done: Güney, skeleton and CI (5.1). Zeynep, schema, migration, seed (5.2).
2. Done: Nisanur, backend core (5.3). Nehir, guest app against mocks (5.5). Azra, staff screens against mocks (5.6). Abed, triage (5.7) and test fixtures.
3. Done: Nisanur, real-time (5.4).
4. Done, in parallel (the decisions below stay in force):
   - **Nehir and Azra:** switch from the mocks to the real API and real-time. Azra: the QR PDF body is `{ roomNumbers }` and the dashboard filter is `?categoryId=&staffId=`. [B1, D7, E2, F1]
   - **Güney:** staging deployment (7.1: Render API and web app, Neon PostgreSQL, Tigris photos) and the deploy jobs in CI. Step 5 needs it. [B4, C1, C8, B6]
     Decided 2026-11-22: the staging API sets `PUBLIC_GUEST_BASE_URL` to the staging web app's
     fixed address, so QR links and CORS use the same address. Per-commit preview URLs are not
     used. (The web app was on Cloudflare Pages until 2026-11-25; see below.)
     Decided 2026-11-23 (Güney):
     - Seed passwords: the seed's fixed demo passwords (`pw-admin` and the rest) stay only
       for local and CI runs. On staging the seed reads the passwords from a secret
       (`SEED_PASSWORD`); production gets no demo data, only an admin account created from
       secrets. Zeynep changes the seed (her task 10).
     - Environments: no GitHub Environments (they needed GitHub Pro on a private repository),
       so GitHub secrets carry the environment in the name (`..._STAGING`, `..._PRODUCTION`).
       Güney's account has GitHub Pro through GitHub Education since 2026-11-26; the secrets stay
       as they are until the submission, so the deploy jobs do not change in the last days.
       Two Neon projects, `qrest-staging` and `qrest-production`, share no data (US-CICD-05).
     - CI tools for deployment are approved (section 6): a Node base image for the API
       Dockerfile (and `wrangler` for Cloudflare Pages, unused since PR #57), each pinned to an exact version at least two
       weeks old. The Render deploy uses `curl` against Render's API; no new tool.
     - API host is Render, not Fly.io. New Fly.io accounts have no free tier (about 2 USD per
       machine per month), which conflicts with D-CICD-6. Render's free web service needs no
       payment card. Two services, `qrest-api-staging` and `qrest-api-production`, built from
       the same Dockerfile, region Frankfurt. What the free plan means (render.com/docs/free
       and /docs/deploys, checked 2026-11-23), and how QRest handles it:
       - It sleeps after 15 minutes without traffic and needs about a minute to wake. Before a
         k6 or ZAP run and before the demo, call `/health` until it answers; the report states
         that latencies are measured on a warm instance.
       - 750 free instance hours per workspace per month, shared by both services. Sleeping
         services use none; do not keep both awake all month with a pinger.
       - No pre-deploy command on the free plan, so migrations do not run in Render: the CI
         deploy job runs `prisma migrate deploy` against the environment's database first, then
         starts the deploy. A failed migration stops the job before the new code goes live.
         Migrations must stay backward compatible with the running version.
       - Ephemeral disk and one instance only: photos go to the object store (already required in
         production); Socket.IO runs on one instance, which the design already assumes.
       - Deploy: Auto-Deploy off on both services. The CI job triggers the deploy through the
         Render API with the commit it tested (staging on merge to main, production on a `v*`
         tag), so production gets exactly the tagged commit. Health check path `/health`.
       - Secrets: `RENDER_API_KEY`, `RENDER_SERVICE_ID_STAGING`, `RENDER_SERVICE_ID_PRODUCTION`
         in GitHub secrets; the API's own settings (`DATABASE_URL`, `QR_SECRET`, `JWT_SECRET`,
         `S3_*`, `GROQ_API_KEY`, `PUBLIC_GUEST_BASE_URL`) only in each Render service's environment.
         The Render API key reaches the whole workspace, so it lives only in GitHub secrets.
       Code in PR #39 (Güney, branch `feat/deploy-staging`), reviewer Nisanur.
     - Photo storage is Tigris, not Cloudflare R2. R2 needs a subscription with a payment
       method on file, which conflicts with D-CICD-6. Tigris is S3-compatible, needs no card,
       and gives 5 GB, free egress and an EU region (`eur`) every month (tigrisdata.com/pricing,
       checked 2026-11-23). Names become provider-neutral: `S3StorageService` and the settings
       `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET` replace the `R2_*`
       names. One private bucket per environment, an access key per bucket. Nisanur changes the
       code and components.md (her task 9), merged before #39; Güney changes the deployment
       diagram, charter and README in #39. Code merged in #51.
     Decided 2026-11-25 (Güney): the web app is a Render static site per environment, not
       Cloudflare Pages (Design Report decision 11, PR #57). `*.pages.dev` did not open on a team
       member's home network or on a mobile network in Turkey, while `*.onrender.com` did; the
       demo may run on a school or mobile network. Staging: `qrest-web-staging`,
       https://qrest-web-staging.onrender.com (API https://qrest-api-staging.onrender.com). Free,
       served from Render's CDN, does not sleep. Render builds it with `VITE_API_URL` from the
       site's environment; the CI job deploys the tested commit through the Render API
       (`RENDER_SERVICE_ID_WEB_*`, `WEB_URL_*`); a rewrite rule `/*` to `/index.html` serves the
       SPA. The Cloudflare Pages project and its token are deleted after PR #57.
   - From Issue #15, alongside step 4 because the testing artifacts are due 2026-11-29:
     - **Abed:** the test work that does not need staging: code coverage in CI; the Software Testing Report skeleton (`docs/testing/REPORT.md`) with the TDD evidence; unit tests named after the user stories; whether SonarQube/SonarCloud may be used on this private repository. [D1, D2, D5, D7, D8, E2, E5]
     - **Zeynep:** security and database tests (constraints, idempotency, no secret in any response), with Abed, in her own PRs. [A2, B3, D4, D7, E2]
     - **Nisanur:** README sections on the architecture and the API; keep Issue #15 up to date as team contact. [B2, C8, D7, E2]
5. Done, after the staging deployment (6.1 to 6.4), in parallel (Playwright was not run; REPORT.md says so):
   - **Abed:** test runs against staging: k6 performance tests, a penetration test (for example OWASP ZAP), Playwright. SonarQube does not wait for staging: it runs in CI (PR #36); Abed writes its results in REPORT.md section 8. k6 against staging goes over the Groq free plan limits (see the Groq decision below); report which part of a run used the model and which the keyword rules. [D3, D5, D6, D7]
   - **Güney:** the AI pipeline document; versioning tag for the milestone. [E3, C3]
6. **Now**, before the submission (the open steps, with who waits for whom, are in
   [docs/ai/team-messages.md](docs/ai/team-messages.md)):
   - **Güney:** done 2026-11-28: version 1.0.0 (PR #79), production, tag and release `v1.0.0`.
     Done 2026-11-29: #62 merged after Yeşim's Approve, its PDF on learn.bilgi.
     Open (2026-11-30): #62, #44 and #84 to #88 were merged after `v1.0.0`, so version 1.0.1 in
     every `package.json` through a PR first (`/health` reads it), then the tag and release
     `v1.0.1`; close the stale issues #42, #48 and #56; delete `ai-usage` after its PR is merged;
     zip of `v1.0.1` (`git archive`) on learn.bilgi by 2026-11-30. [B4, C1, C3, C7, D7, G1]
   - **Abed:** done, #44 merged after #62. [D3, D6]
   - **Nisanur:** C1 and C3 ticked 2026-11-28. Open: the D and E3 ticks (the evidence is merged),
     C7 and G1 after the zip, and E2 when Güney's E2 notes (S1) are done. [A1 to G1, as team contact]
   - **Nehir and Azra:** done, rehearsal checklists merged (#82). [P1]
   - **Everyone:** presentation parts in the team's slide deck and a full rehearsal. [P1 to P5]

Every task, in every step, also keeps A2, B6, C2, C4, C5, C6, E4, E5, F1, F2 and F3 true.

### Decided: AI triage provider is Groq (Güney, 2026-11-22; code merged in #37)

Güney accepted the proposal below: provider Groq, model `openai/gpt-oss-20b`, with the
new prompt and the keyword rules as a safety net. Abed implements it (WBS 5.7, his module),
in one pull request with the document changes listed under "To do"; it was merged as
#37, so the code calls Groq. Measured 2026-11-20/22 with real keys, outside the repository.

- **Gemini free tier does not fit D-AI-3.** `gemini-3.8-flash` is in the key's model
  list, but every call answered 503 ("high demand") or took more than 20 s. The models
  that did answer (`gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.6-flash`)
  took 7 to 20 s. With `TIMEOUT_MS = 3000` every request falls back to the keyword rules,
  so the demo would show the rules, not the model.
- **Groq fits the time limit.** `openai/gpt-oss-20b` on the 108 samples of
  `triage.eval-data.ts`, with the current prompt: median 0.5 s, slowest 1.5 s,
  category 98%, but HIGH recall only 42 to 83% (target 90%, D-AI-4).
- **Proposal, measured on the same set:**
  1. Provider Groq, model `openai/gpt-oss-20b`, same JSON-schema answer.
  2. Prompt defines the priorities: HIGH = damage or harm if it waits (water leaking,
     overflowing or flooding; sparks, shocks, burning smell; fire, smoke, gas; safety or
     health risk), and "when unsure between NORMAL and HIGH for these, choose HIGH";
     NORMAL = broken item with no damage or risk, and ordinary requests; LOW = can wait.
     Result: category 100%, HIGH recall 100%, 1 false HIGH out of 42 per language
     ("the socket is broken").
  3. Keyword rules stay as a safety net: HIGH if the model or the rules say HIGH.
     Remove `'not working'` and `'çalışmıyor'` from `HIGH_KEYWORDS` first; with them,
     every "X is not working" becomes HIGH (6 false HIGH per language), and the eval set
     labels those NORMAL. The same list is used by the fallback, so this also fixes the
     no-model path.
- **Limits of the measurement.** The eval set is generated from templates, and the new
  prompt names the same words ("leaking", "overflowing"), so 100% is optimistic; a real,
  independently labeled corpus (US-AI-06 scenario 6.2) is still needed. Results vary
  between runs even at `temperature: 0`.
- **To do (Abed, one PR):** change `llm.client.ts` (Groq's OpenAI-compatible HTTPS API
  through the built-in `fetch`, as today; no new package), the prompt and `HIGH_KEYWORDS`;
  replace `GEMINI_API_KEY` / `GEMINI_MODEL` with `GROQ_API_KEY` / `GROQ_MODEL` in
  `apps/api/.env.example`; keep `TIMEOUT_MS = 3000`; check the US-AI-01 and US-AI-04 tests;
  update Design Report section 6.1 (decision, reason, and the privacy trade-off rewritten
  for Groq's own data terms, checked at the source) and decision 4 of its table, and the
  AI provider row of `components.md`, in the same pull request (section 8).
- **Key.** The staging and production key is created by Güney and stored only in Render
  secrets. No key in the repository, in CI or in a chat; without a key the API uses the
  keyword rules, so tests and local work need none.
  Done 2026-11-23: Güney created the Groq account (free plan, no payment card) and
  two keys, one for staging and one for production, so one can be revoked alone. They are
  kept outside the repository until the API services exist, then go into Render secrets.
- **Zero Data Retention is on** (Güney, 2026-11-23, Groq console, Settings > Data Controls).
  Groq keeps no request or answer after processing it. The guest's description can hold
  personal data (health, names), and Groq's sources disagree on the default retention, so
  the setting removes the doubt. Cost: no batch or fine-tuning, which QRest does not use.
  Design Report 6.1 cites this setting for the privacy trade-off.
- **Free plan limits** (Groq rate-limits page, checked 2026-11-23): `openai/gpt-oss-20b`,
  30 requests and 8,000 tokens per minute, 1,000 requests per day, counted per Groq
  organization (staging and production share them). Normal use and the demo fit. A k6 run
  (D3) goes over them: the extra requests get 429 and use the keyword rules, so the guest
  still does not wait, but such a run measures the fallback, not the model; the report says so.
  The 108-sample eval takes a few minutes because of the per-minute limit.

## 2. Repository layout and commands

pnpm monorepo, Node 22 (CI), pnpm 10.34.9 (`packageManager` in `package.json`;
if pnpm is not installed, use `npx -y pnpm@10.34.9 ...`).

| Path | What |
|---|---|
| `apps/api` | NestJS 11 API, Express 5, Prisma 6 (`prisma/schema.prisma`, migrations, seed) |
| `apps/web` | React 18, Vite 6, React Router, TanStack Query, Tailwind; `src/guest/` and `src/staff/` |
| `packages/shared` | Enums, event names, error codes shared by API and web; import from `@qrest/shared`, never redefine |
| `src/app.js`, `src/triage.js` | Bridges the acceptance tests load; do not change their exports |
| `tests/` | Acceptance tests per user story (`US-*`), fixtures in `tests/support/` |
| `ci/` | `expected-failures.json` and its checker |
| `docs/` | Charter, plan, requirements, analysis, design (reports are Markdown, diagrams PlantUML) |

```bash
pnpm install
pnpm -r build
export DATABASE_URL="postgresql://$(whoami)@localhost:5432/qrest_dev"
# Test-only values, the same as in .github/workflows/ci.yml; never real secrets.
export QR_SECRET=test-qr-secret-do-not-use-in-production
export JWT_SECRET=test-jwt-secret-do-not-use-in-production
export PUBLIC_GUEST_BASE_URL=https://guest.qrest.test
cd apps/api && pnpm exec prisma migrate deploy && pnpm db:seed && cd ../..
pnpm test --json --outputFile=jest-results.json
node ci/check-expected-failures.js jest-results.json
```

Run Prisma only from `apps/api` with `pnpm exec prisma ...`. A bare `npx prisma`
outside the repository downloads another Prisma version. Never run
`prisma migrate reset` from an AI agent; a person runs it.

Without `QR_SECRET` and `JWT_SECRET` the API signs with a random key and the
guest tests fail with 401. Against a locally running API, open the web app at
`http://localhost:5173` (not `127.0.0.1`, not another port): the API allows only
the origin of `PUBLIC_GUEST_BASE_URL`, which is `http://localhost:5173` when the
variable is unset (CORS, PR #23).

## 3. Branches, pull requests and reviews

- `main` holds what is delivered. Nobody commits to `main` directly.
- Work happens on `feat/<topic>` (or `fix/`, `docs/`, `test/`) branches created
  from `main`, and pull requests go into `main`.
- Versions: semantic versioning, one version in every `package.json`; each
  delivered milestone gets a tag `vX.Y.Z` (README, "Versions").
- One pull request per piece of work. Its description says what changed, which
  tests turned green, every new package, any place where the code follows a test
  instead of the design, and `#15` when it fixes a review item.
- CI must be green: tests (with the expected-failures list), secret scan, Semgrep.
- Reviewer: Güney. Feedback is given on the pull request, not in chat.
- Order of a pull request (decided by Güney, 2026-11-23; C4, C5, A2):
  1. The author pushes, CI runs, and the author asks for a review.
  2. The reviewer comments on the pull request. The reviewer never pushes to the
     author's branch; the author pushes the fixes as new commits, under their own account.
  3. Merge only after an **Approve** review from someone other than the author, with CI green.
     A review with comments only is not enough.
  4. Güney's own pull requests are approved by the owner of the area they touch (for
     example Abed for test and CI work, Nisanur for the API) or by Nisanur as team contact.
  5. The author merges, after the Approve and with CI green (merge commit, then delete the
     branch). GitHub writes the merge commit under the person who merges, so authors keep
     their own work in their own history (A2). When the order matters, the reviewer writes
     "merge after #N" in the approval and the author waits. Güney merges his own pull
     requests after their approval.
  Since 2026-11-26 GitHub enforces part of this on `main` (Güney's account has GitHub Pro
  through GitHub Education; branch protection decided by Güney): a pull request is required,
  with 1 Approve; a new commit dismisses an earlier Approve, so the reviewer approves again;
  the CI jobs `test`, `secret-scan`, `static-analysis` and `docker-build` must pass (`coverage`
  does not gate, #31); no force push, no deletion of `main`. Admins (Güney) may bypass it, for
  an emergency only. Points 4 and 5 (who approves, who merges) are still kept by people.
- Each person edits only their own folders and files. A change in someone else's
  area is made by that person, or by Güney as a commit marked "on behalf of <name>".
- Delete a branch after it is merged.

## 4. Tests and the expected-failures list

- The acceptance tests were written before the code (PR #2, "fail by design").
  They are the acceptance criteria. Only Abed edits `tests/`.
- CI fails for a failing test that is not on `ci/expected-failures.json`, and for
  a listed test that now passes. When your change turns tests green, remove them
  from the list in the same pull request:
  `node ci/check-expected-failures.js jest-results.json --write`, then review the diff.
- Tests run with `--runInBand`; `resetDatabase()` empties and reseeds the database
  before each test and refuses any non-local database.
- If a test contradicts `docs/design/arch/components.md`, stop and ask Güney.

## 5. Design contract

- Names of modules, classes, methods and routes come from
  `docs/design/arch/components.md` and `docs/design/class/backend-services.puml`.
  Do not rename; if a name must change, ask Güney and update the diagrams in the same PR.
- Request bodies use ids and the field names of `schema.prisma`: `categoryId`,
  `departmentId`, `staffId`, `nameTR`, `nameEN`, `slaTargetMinutes`, `score`,
  `status`. A category name is never accepted in a body.
- Room numbers are strings (`"101"`). The guest's room comes only from the QR token.
- Roles are the uppercase enum values `STAFF`, `MANAGER`, `ADMIN`.
- Responses carry the id and a readable key side by side: `categoryId` and
  `category` (= `Category.nameEN`), `assignedStaffId` and `assignee` (= username).
- Errors carry a code from `ApiErrorCode` / `FieldErrorCode` in `packages/shared`;
  the web app turns codes into TR/EN sentences.
- The QR link is `PUBLIC_GUEST_BASE_URL` + `/g/` + token.
- The interface may hide what a role cannot do, but the API always checks roles
  and ownership itself (403).
- Web mocks are opt-in: `import.meta.env.VITE_USE_MOCKS === 'true'`, loaded with a
  dynamic `import()`, never in a production build.

## 6. Packages and secrets

- No new package without Güney's approval. Pin exact versions (no `^`), each at
  least two weeks old, and list it in the PR description.
- Approved tools so far: the Node base image `22.23.4-bookworm-slim` (deployment,
  2026-11-23; `wrangler` was approved too and is no longer used after PR #57); the OWASP ZAP image `ghcr.io/zaproxy/zaproxy:2.16.1` for the
  passive baseline scan of D6 (PR #44, Güney, 2026-11-23).
- Never commit a secret. Real values live in Render secrets and GitHub secrets;
  `.env.example` files list the names with empty or test values. CI uses
  test-only values. gitleaks checks every pull request.

## 7. AI usage

- Team members use AI coding agents (Claude Code) for design drafts, code, tests,
  reviews and documents. This file is the agents' shared instruction set.
- The agent proposes; a person reviews and decides. Every change goes through a
  pull request and CI like any other.
- AI attribution lines in commits and pull requests are allowed.
- When an agent's output was wrong and a person caught it, note it in the pull
  request (what was wrong, how it was found). The reports collect these cases.
- Do not paste secrets or personal data into an AI tool.

## 8. Documents

- Reports are Markdown in `docs/` (`REPORT.md` per phase), diagrams in PlantUML
  next to their rendered PNG.
- When a decision is made, record it in the matching document (components.md,
  the report's decision table, this file) in the same pull request.
