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
pnpm test --json --outputFile=jest-results.json
node ci/check-expected-failures.js jest-results.json          # what changed
node ci/check-expected-failures.js jest-results.json --write  # rewrite the list, then review the diff
```

Run it with `DATABASE_URL` set, as CI does; otherwise the health and logging tests fail locally only because there is no database.
