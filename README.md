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

## Branches and pull requests

- `main` holds what is delivered. Changes arrive only through a pull request with a green CI and one approving review; nobody pushes to `main` directly. (GitHub enforces branch protection on a private repository only with GitHub Pro, so for now the rule is kept by the team and checked in review.)
- Work happens on short-lived branches named `feat/<topic>`, `fix/<topic>`, `test/<topic>` or `docs/<topic>`, created from `main`.
- A pull request describes what changed, which tests turned green, every new package, and links the review issue it fixes (`#15`).
- After the merge the branch is deleted.
- The full rules for the team and for AI coding agents are in [CLAUDE.md](CLAUDE.md).

## Versions

Semantic versioning, one version for the whole repository (the `version` field of every `package.json`). `GET /health` reports it (or `APP_VERSION` when the deployment sets it).

- Each delivered milestone on `main` gets an annotated tag `vMAJOR.MINOR.PATCH` and a GitHub release.
- Until the final submission the major version is 0: a new milestone raises MINOR, a fix after a delivery raises PATCH. The final submission is `v1.0.0`.

| Tag | Milestone |
|---|---|
| `v0.3.0` | Requirements, analysis and design delivered; backend, real-time, guest and staff apps against the design, CI with tests, secret scan and Semgrep |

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

## Static analysis

CI runs [Semgrep](https://semgrep.dev) with the `p/typescript` and `p/nodejs` rule packs on every pull request; a finding fails the job, and the report is kept as the `semgrep-sarif` artifact of the run. The charter names CodeQL, but the CodeQL terms allow free use only on open-source code (and for academic research); on a private repository it needs GitHub Advanced Security. Semgrep's rules may be used for internal purposes on private code. If the repository becomes public, CodeQL can be added next to it.

Run it locally: `pip install semgrep==1.183.0`, then `semgrep scan --config p/typescript --config p/nodejs --metrics=off --error apps packages src ci`.
