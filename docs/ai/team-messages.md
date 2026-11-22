# Team task messages

The task messages Güney sends to each team member. Each block is self-contained,
because each person gives it to their own AI coding agent. The rules behind every
task are in [CLAUDE.md](../../CLAUDE.md); the requirement IDs (A1, B4, D7, ...) are
the rows of its table "Instructor's requirements (Issue #15)".

Newest round on top. This file and `CLAUDE.md` are kept on the branch `ai-usage`
and reach `main` only through a pull request.

---

## Step 4 of the code phase (2026-11-22): after v0.3.0, with the Issue #15 items

The testing artifacts (D) are due 2026-11-29. Every task meets all of the
instructor's requirements it touches, also the ones already ticked, and keeps
A2, B6, C2, C4, C5, C6, E4, E5, F1, F2 and F3 true.

### Abed

```
Abed, your next tasks (step 4, the parts that do not need staging; step 5 after the staging deployment). Give this message and CLAUDE.md to your agent.
Requirements to meet: D1, D2, D5, D7, D8, E2, E5 now; D3, D6 after the staging deployment.

1. Code coverage in CI (D2): run Jest with coverage in the test job and keep the report as a run artifact. No new package unless Güney approves it.
2. Unit tests tied to the user stories (D1): name each test after the US-* story it checks. Module owners give you the cases for their module.
3. Software Testing Report skeleton (D7): docs/testing/REPORT.md in the format of the other reports (sections per test type, results, tools). Each module owner writes the part for their module.
4. TDD evidence (D8): in the report, show that the acceptance tests were written before the code (PR #2, 2026-10-08) and how ci/expected-failures.json shrank from 150 to 14 (git history).
5. SonarQube (D5): check whether SonarQube/SonarCloud may be used on this private repository (license, plan). Write the result and a recommendation into the PR; Güney decides.
6. Step 5, after Güney's staging deployment: k6 performance tests against staging (D3; limits from D-RT-1, D-DASH-4, US-AI-04) and a penetration test such as OWASP ZAP (D6), with the findings in the report.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2) and any agent mistake you caught (E5).
```

### Zeynep

```
Zeynep, your next tasks (step 4, from Issue #15). Give this message and CLAUDE.md to your agent.
Requirements to meet: A2, B3, D4, D7, E2.

The instructor noted that one member has very few commits (A2). Your work in this step goes in your own branches and pull requests, with commits under your linked GitHub account.

1. Security and database tests with Abed (D4): unique constraints (one username, one room number, one rating per request), the idempotent request creation (same room + same key = one request), no password or secret in any response. Agree with Abed where the tests go (tests/ is his folder; he reviews).
2. Database part of the testing report (D7): what the tests check and their results.
3. If a test shows that the schema must change (B3): a new Prisma migration, and the ER and class diagrams updated in the same PR.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).
```

### Nisanur

```
Nisanur, your next tasks (step 4, from Issue #15). Give this message and CLAUDE.md to your agent.
Requirements to meet: B2, C8, D7, E2; as team contact, Issue #15.

1. README (C8, B2): a section on the architecture (modules, real-time, data flow; link components.md and the diagrams) and a section on the API (routes, auth, error codes; the source of truth stays components.md).
2. Backend part of the testing report (D7): what the API tests cover and the open points (token after deactivation, CORS).
3. As team contact: keep Issue #15 current. Tick a box only with evidence (file, PR or commit) in a comment.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).
```

### Nehir

```
Nehir, your next task (step 4). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, D7, E2, F1; prepare P1 with Azra.

1. Switch the guest app from the mocks to the real API (B1): VITE_USE_MOCKS off, VITE_API_URL set, and the live status over the guest SSE stream GET /g/:qrToken/stream (request.updated { id, status }).
2. Check every guest flow against the API: create (201 and the repeat 200), list, read, photo, cancel, rate ({ score }), invalid token (401).
3. If a flow differs from its sequence diagram, update the diagram in the same PR (F1).
4. Guest part of the testing report (D7).
5. With Azra: the use-case walkthrough for the presentation (P1) on the deployed app.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).
```

### Azra

```
Azra, your next task (step 4). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, D7, E2, F1; prepare P1 with Nehir.

1. Switch the staff, manager and admin screens from the mocks to the real API and Socket.IO /staff (B1).
2. Two differences the backend PR #13 listed: the QR PDF body is { roomNumbers }, and the dashboard filter is ?categoryId=&staffId=.
3. Then switch staff/errors.ts to ApiErrorCode from @qrest/shared and drop the code that reads both field forms.
4. If a flow differs from its sequence diagram, update the diagram in the same PR (F1).
5. Staff screens part of the testing report (D7).
6. With Nehir: the use-case walkthrough for the presentation (P1) on the deployed app.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).
```

### Güney (own tasks, for the record)

```
1. Step 4: staging deployment and deploy jobs in CI (B4, C1, B6); the live link and deployment notes in the README (C8).
2. Step 5, after the deployment: the AI pipeline document (E3) and the milestone tag (C3).
3. Step 6, before the submission: clean repository, final tag, zip on learn.bilgi (C7, G1); presentation workflow part (P2) and the rehearsal (P5).
```
