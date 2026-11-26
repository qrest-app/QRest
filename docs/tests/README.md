# Software test document: where everything is

The software test deliverable of QRest (CMPE 331, Issue #15 items D1 to D8). The report itself is [`docs/testing/REPORT.md`](../testing/REPORT.md). This folder holds the artifacts the course asks for, one folder each.

| Asked for | Where | In short |
|---|---|---|
| Traceability matrix; requirements and code coverage | [`coverage/`](coverage) | 62 stories and 154 scenarios. **117 scenarios (76.0%) covered** by a passing test, 0 failing, 0 without a test; 28 automated tests are unit tests. API code coverage **91.9% lines**, 77.3% branches |
| Non-functional tests and their results | [`non-func-tests/`](non-func-tests) | Security, data integrity, reliability, performance at scale, configuration safety: **39 of 39 pass**. Load tests (k6) and penetration scan (OWASP ZAP) against staging |
| SonarQube results and mitigation | [`quality/`](quality) | Quality gate **passed**; 10 issues, **none of high severity**; each one is fixed by its owner or accepted with a reason. One is already fixed (#60): 9 open on `main` at `1217c8a` |
| Important tests and how to read the results | [REPORT.md §10](../testing/REPORT.md#10-important-tests-and-how-to-read-the-results) | The twelve tests that matter most, and what their results mean |
| Results by module | [REPORT.md §9](../testing/REPORT.md#9-results-by-module) | API, database, guest app, staff screens and AI triage, each written by its owner |

Figures are from `main` at commit `eea2190` (2026-11-24) unless a file says otherwise. The tests themselves are in [`tests/`](../../tests).

To rebuild the matrix after a change:

```bash
pnpm test --json --outputFile=jest-results.json
node ci/traceability-matrix.js jest-results.json > docs/tests/coverage/traceability-matrix.md
```

The staging environment the load and penetration tests run against: web app https://qrest-web-staging.onrender.com, API https://qrest-api-staging.onrender.com.
