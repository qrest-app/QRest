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

### Done (code phase, step 2)

- Skeleton, CI (tests with the expected-failures list, gitleaks, Semgrep): Güney.
- Code merged into `main`, versioning and tag `v0.3.0`, merged branches deleted: Güney.
- Schema, migration, seed: Zeynep (PR #8).
- Backend core, admin, dashboard and real-time: Nisanur (PR #13).
- Guest app against mocks: Nehir (PR #12).
- Staff, manager and admin screens against mocks: Azra (PR #11).
- Test fixtures and per-test isolation: Abed (PR #9). AI triage: Abed (PR #10, open).

### Current tasks (step 3, from Issue #15)

Same number = in parallel. The software testing artifacts are due 2026-11-29.

1. **Güney:** staging deployment (Fly.io API, Neon PostgreSQL, Cloudflare Pages web, R2 photos) and the deploy jobs in CI. Performance and penetration tests need it.
2. In parallel:
   - **Abed:** finish PR #10; the test field-name PR (`score`, `status`, room as a string); code coverage in CI; the Software Testing Report skeleton (`docs/testing/REPORT.md`) with the TDD evidence; check whether SonarQube/SonarCloud may be used on this private repository.
   - **Zeynep:** security and database tests (constraints, idempotency, no secret in any response), with Abed.
   - **Nisanur:** README sections on the architecture and the API.
   - **Nehir and Azra:** switch from the mocks to the real API and real-time (WBS step 4). Azra: the QR PDF body is `{ roomNumbers }` and the dashboard filter is `?categoryId=&staffId=`.
3. After the staging deployment, in parallel:
   - **Abed:** k6 performance tests and a penetration test (for example OWASP ZAP) against staging.
   - **Güney:** the AI pipeline document.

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
cd apps/api && pnpm exec prisma migrate deploy && pnpm db:seed && cd ../..
pnpm test --json --outputFile=jest-results.json
node ci/check-expected-failures.js jest-results.json
```

Run Prisma only from `apps/api` with `pnpm exec prisma ...`. A bare `npx prisma`
outside the repository downloads another Prisma version. Never run
`prisma migrate reset` from an AI agent; a person runs it.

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
- Never commit a secret. Real values live in Fly.io secrets and GitHub secrets;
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
