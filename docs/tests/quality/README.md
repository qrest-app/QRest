# Code quality: SonarQube results and mitigation

SonarQube Community Edition analyses the source on every CI run. It runs in the `coverage` job, against a throwaway server, so the code does not leave the runner (decision of 2026-11-22, REPORT section 8).

The first analysis was the run on `main` at commit `eea2190`, 2026-11-24: CI run [45273611410](https://github.com/Guney-Tepeli/QRest/actions/runs/45273611410), 10 open issues. The figures below are from the latest run, on `main` at `05d9454`, 2026-11-29: CI run [46250629031](https://github.com/Guney-Tepeli/QRest/actions/runs/46250629031), artifact `sonarqube-report`. The raw files of that artifact are in [`sonarqube/`](sonarqube):
- `summary.md`;
- `measures.json`;
- `quality-gate.json`;
- `issues.json`;
- `hotspots.json`.

**From 10 to 7.**
- `1217c8a` (2026-11-25, after #60; CI run [45647847952](https://github.com/Guney-Tepeli/QRest/actions/runs/45647847952)): 9 open issues; issue 9 is gone.
- After #69 (Nehir): issues 1–3 are gone.
- #40 (Nehir, merged 2026-11-26, after the first run) brought issue 11, the same pattern as 4–7.
- `05d9454` (2026-11-29): **7 open issues** (4–8, 10, 11).

## Result

| Measure | Value |
|---|---|
| Quality gate | **Passed** ("Sonar way", no failing condition) |
| Lines of code analysed | 9,074 (`apps/api/src`, `apps/web/src`, `packages/shared`, `src`) |
| Coverage (from the c8 report) | 89.9% |
| Duplicated lines | 0.2% |
| Security hotspots | 0 |
| Open issues | 7: 0 blocker, 0 critical, 7 major (old scale); 0 high, 7 medium by highest impact (new impact scale; `ui.tsx:58` also has a low maintainability impact, so `summary.md` counts 8 impacts) |

SonarQube reported **no issue of high severity** (blocker or critical, or "high" impact). The highest severity found is **major / medium**, so the strategy below covers all eleven issues found so far (ten in the first run, one later).

## Issues and mitigation

| # | Where | Rule | What SonarQube says | Assessment | Mitigation |
|---|---|---|---|---|---|
| 1 | `apps/web/src/guest/GuestApp.tsx:184` | S2245, vulnerability | `Math.random()` is not safe | Used only as a fallback for the request's idempotency key, when `crypto.randomUUID()` is missing (very old browsers). The key is not a secret. It only makes a repeated submit idempotent, and the API scopes it to the room (US-FORM-04). Low real risk | **Fixed** in #69 (Nehir): the fallback is a UUID v4 built from `crypto.getRandomValues()`, which every supported browser has. Gone in the run on `05d9454` |
| 2, 3 | `apps/web/src/guest/GuestApp.tsx:144`, `apps/web/src/guest/routes.tsx:27` | S9383, bug | A promise is not awaited and has no rejection handler | Line 144 uses `Promise.allSettled`, which never rejects; line 27 is `navigate()` of React Router, whose returned promise is not used. No error is lost today, but a later change could hide one | **Fixed** in #69 (Nehir): both calls are marked `void`; `Promise.allSettled` never rejects and the promise of `navigate()` is not used, so no error was lost. Gone in the run on `05d9454` |
| 4–7 | `apps/api/src/config.ts:104`, `apps/web/src/staff/config.ts:10`, `apps/web/src/staff/mock/server.ts:89, 617` | S8786, code smell | A regular expression can backtrack | `/\/+$/` and `/=+$/` remove trailing `/` or `=`. The input is a setting from the environment (the base URL) or a short token in the mock, never user input, so slow backtracking cannot be triggered from outside | Accept, with this reason. Optional: replace with a loop or `trimEnd`-style helper. The mock never reaches a production build (CLAUDE.md section 5) |
| 8 | `apps/web/src/staff/admin/QrCodesPage.tsx:115` (line 112 in the first run) | S6853, code smell | A form label must have accessible text | Accessibility (US-A11Y-01). The PNG/PDF choice is a `<label>` around a radio button, and its text comes from the translation function `t()` in nested `<span>` elements. Static analysis cannot see translated text, so this is most likely a false positive | Check it with axe-core in the Playwright run on staging. If axe finds no problem, accept it with that evidence; otherwise add an `aria-label`. Owner: Azra (fix), Abed (axe run). The Playwright run was not done before the submission (REPORT §5), so the issue stays open |
| 9 | `apps/web/src/staff/dashboard/DashboardPage.tsx:118` | S6825, code smell | `aria-hidden` on an element that can take focus | The bar of the chart is decoration; the number is in the cell before it. Screen readers skip it, which is intended; the rule fires on the table cell | **Fixed** in #60 (Azra, merged 2026-11-25): `aria-hidden` moved to the inner `<div>`. The issue is gone in the run on `1217c8a` |
| 10 | `apps/web/src/staff/ui.tsx:58` | S6845, code smell | `tabIndex` on a non-interactive element | This is on purpose: a scrollable table region must take keyboard focus, so keyboard users can scroll it (WCAG 2.1.1, US-A11Y-02). It has `role="region"` and an accessible name | Accept, with this reason |
| 11 | `apps/web/src/guest/api.ts:4` | S8786, code smell | A regular expression can backtrack | Came with #40 (guest app on the real API), merged after the first run. `/\/+$/` removes trailing `/` from `VITE_API_URL`, a build setting, never user input; the same case as 4–7 | Accept, with the reason of 4–7 |

**Plan.**
- **Accepted (4–7, 10, 11):** these issues have a written reason above.
- **To check (8):** the axe-core run decides whether it is accepted or fixed; it was not done before the submission.
- **Fixed (9):** Azra, #60.
- **Fixed (1–3):** Nehir, #69.
- **Watching the result:** the quality gate is recorded, not enforced, so a new issue does not block a merge. The `sonarqube-report` artifact of every run on `main` shows whether the count goes down.

## The other static checks

Both run on every pull request and must be green to merge:
- **Semgrep**, a security scanner of the source code (SAST): no open finding.
- **gitleaks**, a secret scan over the whole git history: no secret found.

These two cover what SonarQube does not enforce: a finding blocks the merge.
