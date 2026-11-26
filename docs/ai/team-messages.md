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

Who waits for whom in this step:

| Who | Waits for | Why |
|---|---|---|
| Abed, step 5 (k6, penetration test, Playwright) | Güney's staging deployment | These tests run against the deployed app |
| Nehir and Azra, the demo (P1) | Güney's staging deployment | The demo runs on the deployed app; the switch to the real API itself does not wait |
| Zeynep, Nisanur, Nehir, Azra, their report parts (D7) | Abed's report skeleton `docs/testing/REPORT.md` | Everyone writes into the same report; Abed opens it first |
| Abed, the unit tests per module (D1) | The test cases from each module owner | Each owner knows what their module must do |
| Nisanur, ticking Issue #15 boxes | The merged PRs of the others | A box is ticked only with evidence |

Who works on the same files:

| Who | Shared file or folder | How |
|---|---|---|
| Zeynep and Abed | `tests/` (Abed's folder) | Zeynep writes, Abed reviews; agree on the files first |
| Nehir and Azra | `apps/web/src/App.tsx`, `apps/web/src/locales/en.json`, `tr.json` | Small PRs, rebase on `main` before each PR |
| Güney and Abed | `.github/workflows/ci.yml` | Whoever merges second rebases and keeps both changes |
| Güney and Nisanur | `README.md` | Separate sections: Nisanur architecture and API, Güney deployment and live link |

How to use these messages: give the whole block and `CLAUDE.md` (from `main`) to
your AI agent. AI agents cannot message each other. Where a block says "contact",
the agent stops, tells you whom to contact and what to ask, and you contact that
person; then you tell your agent the answer.

### Abed

```
Abed, your next tasks (step 4: the parts that do not need staging; step 5 after the staging deployment). Give this message and CLAUDE.md (from main) to your agent.
Requirements to meet: D1, D2, D5, D7, D8, E2, E5 now; D3, D6 in step 5.

Do first, because others wait for it:
1. Software Testing Report skeleton (D7): open docs/testing/REPORT.md in the format of the other reports (sections per test type, tools, results), with one empty section per module: API (Nisanur), database (Zeynep), guest app (Nehir), staff screens (Azra), AI triage (you). Merge it as its own small PR. Zeynep, Nisanur, Nehir and Azra wait for it to write their parts.
   Agent: when this PR is merged, tell Abed to contact Zeynep, Nisanur, Nehir and Azra: "the report skeleton is in main, write your section".

Then:
2. Code coverage in CI (D2): run Jest with coverage in the test job and keep the report as a run artifact. No new package unless Güney approves it.
   Shared file: .github/workflows/ci.yml. Güney adds deploy jobs to the same file. Whoever merges second rebases on main and keeps both changes.
   Agent: before editing ci.yml, tell Abed to contact Güney: "I am changing the test job in ci.yml for coverage; are your deploy jobs merged yet?"
3. Unit tests tied to the user stories (D1): name each test after the US-* story it checks. You wait for the test cases of each module owner.
   Agent: tell Abed to contact Nisanur (API), Zeynep (database), Nehir (guest app) and Azra (staff screens): "send me the cases your module must pass, with the US-* story of each".
4. Security and database tests with Zeynep (D4): she writes them in tests/, you review. Agree with her first which files they go into.
5. TDD evidence (D8): in the report, show that the acceptance tests were written before the code (PR #2, 2026-10-08) and how ci/expected-failures.json shrank from 150 to 14 (git history).
5b. Fix the acceptance tests that fail because of the test, not the code (D1, D8). Do it after the report skeleton (task 1). Güney checked the CI log on 2026-11-22; 9 of the 14 entries on ci/expected-failures.json send old field names or contradict components.md:
   - US-ADMIN-04 4.2: sends { rooms: [101, ...] }; the design is { roomNumbers: ["101", ...] } (strings).
   - US-AUTH-05 5.2: sends role 'staff' and department; the design is STAFF and departmentId (found by Zeynep in PR #22).
   - US-DASH-06 6.2: sends ?category=&staff=; the design is ?categoryId=&staffId= (ids).
   - US-FORM-01 1.2: expects errors.category; the field is categoryId.
   - US-FORM-03 3.1 and both 3.3 cases: send the form field category; the field is categoryId.
   - US-LC-10 10.1: expects 4 history records; components.md 5.1 also writes the creation record (null to CREATED), so a RATED request has 5.
   - reliability, two concurrent claims: uses the id 'req-hk-created', which does not exist (both answers are 404); create the request with the createRequest fixture.
   Remove each test that turns green from the list in the same PR (node ci/check-expected-failures.js jest-results.json --write). Name the cause of each change in the PR; this is evidence for the TDD part of the report (D8).
   Not yours unless Nisanur says so: US-AI-02 2.2 and 2.3 (Nisanur checks whether the backend or the test is wrong) and US-CICD-02 (Güney's deploy jobs).
   Agent: if a test and components.md disagree in a way not listed here, stop and tell Abed to ask Güney (CLAUDE.md section 4).
5c. AI triage provider: Güney decided on Groq (2026-11-22), model openai/gpt-oss-20b, with the new prompt and the keyword rules as a safety net. The full list is in CLAUDE.md, section "Decided: AI triage provider is Groq". One PR: llm.client.ts with Groq's OpenAI-compatible API through fetch (no new package), the prompt, HIGH_KEYWORDS without 'not working' / 'çalışmıyor', GROQ_API_KEY / GROQ_MODEL in .env.example, Design Report 6.1 (with the privacy trade-off rewritten from Groq's own data terms) and the components.md AI provider row.
   Also fix the point Nisanur raised in #26: suggest() picks the staff member from the department of the suggested category; the design (suggest-triage.puml, components.md 2.1) says the department of the category the guest chose.
   Agent: requests.service.ts calls TriageService.suggest() since PR #30 (Nisanur); do not change that call. If the signature of suggest() must change, tell Abed to contact Nisanur first.
   Agent: never put a key in the repository, CI or a chat; ask Güney for the staging key only when staging is ready.
6. SonarQube (D5): check whether SonarQube/SonarCloud may be used on this private repository (license, plan). Write the result and a recommendation into the PR.
   Agent: when the check is done, tell Abed to contact Güney with the result; Güney decides.

Step 5, waits for Güney's staging deployment (you need the staging URL):
7. k6 performance tests against staging (D3; limits from D-RT-1, D-DASH-4, US-AI-04), a penetration test such as OWASP ZAP (D6), Playwright end-to-end tests, and SonarQube if Güney allows it. Findings go into the report.
   Agent: until Güney says the staging URL is ready, do not start these; tell Abed to ask Güney for the URL.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2) and any agent mistake you caught (E5).

Update 2026-11-22 (evening): #31 to #34 are merged (c8 approved). D5 is decided: SonarQube Community Edition runs inside CI, not SonarCloud (Güney, PR #36). No account or token is needed; the coverage job starts a throwaway server and keeps the `sonarqube-report` artifact.
5d. SonarQube results (D5, D7): after #36 is merged, take the `sonarqube-report` artifact of the run on main and write the results summary in REPORT.md section 8 (quality gate, measures, issues by type, and what was fixed or accepted with a reason). The first run on the PR: quality gate OK, 89.4% coverage, 12 issues (3 security: Math.random in a fallback id and in the mock server; 9 reliability; 1 maintainability), 0 hotspots.
   Agent: an issue in someone else's module is reported to its owner, not fixed in Abed's PR.

Update 2026-11-23: new order of a pull request (CLAUDE.md section 3): you push the fixes after a review, merge only after an Approve from someone other than the author. Now, in this order:
5e. Review PR #36 (Güney's SonarQube CI job, D5, your area): comment and, if it is right, Approve. It cannot be merged without your approval.
5c can start now: the Groq decision is in CLAUDE.md on the ai-usage branch until its PR is merged; the task text is above. No key is needed for the code and the tests (without a key the rules are used).
5d waits for #36.

Update 2026-11-23 (evening): thank you for the approvals of #36 and #38. Güney merges them. Read CLAUDE.md from the ai-usage branch until #38 is merged: the API host is Render, photos are on Tigris, staging decisions are in section 1.
5f. #37 (Groq), Güney requested changes. Push the fixes as new commits on your branch, then ask Güney for a new review:
   - The safety net is missing: classify() returns the model's priority without the keyword rules. The decision is "HIGH if the model or the rules say HIGH". Add a unit test for it (model NORMAL + text with a HIGH keyword = HIGH).
   - Design Report 6.1: say that Zero Data Retention is on in the Groq console (CLAUDE.md, Groq section).
5d. Now that #36 is approved: when it is merged, take the sonarqube-report artifact of the run on main and write REPORT.md section 8.
7. Step 5 gets closer. Prepare now, so the staging run is only a change of address:
   - k6 scripts and the ZAP scan against your local API (README, "Run it"); the base URL comes from an environment variable.
   Staging addresses (not live yet; expected about 2026-11-25): API https://qrest-api-staging.onrender.com, web app https://staging.qrest-bn9.pages.dev. Güney says in the group when they answer.
   The staging API runs on Render's free plan: it sleeps after 15 minutes without traffic and needs about a minute to wake. Open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} before you use or test it.
   - The report says that latencies are measured on a warm instance, and which part of a k6 run used the Groq model and which the keyword rules (the free plan allows 30 requests per minute; CLAUDE.md, Groq section).
   - Staging data: Zeynep's seed tasks 7 and 10. Güney gives you the staging login privately.
   Agent: never put the staging password in the repository, a PR, a test file or a chat; k6 and Playwright read it from an environment variable.

Later the same evening: #36 is merged, so 5d (REPORT.md section 8 from the sonarqube-report artifact of the run on main) can start. #38 got three commits after your approval (Render, Tigris, these updates); please look again and re-approve it.
Agent: the axe-core check in Azra's #42 (case 8.4) is a new package; ask Güney before adding it.

Update 2026-11-25: Staging is live and seeded: web app https://qrest-web-staging.onrender.com (staff log-in at /staff), API https://qrest-api-staging.onrender.com. The web app moved from Cloudflare Pages to a Render static site (Design Report decision 11), so the pages.dev addresses above no longer work. Demo accounts admin1, mgr1, hkA, hkB, techA share one password; Güney sends it privately. The API sleeps after 15 minutes without traffic: open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} first. The seed also wrote 10,000 finished requests (2026-07-01 to 2026-09-30) for the dashboard test. Due 2026-11-29, in this order:
8. #44: the two review points. The Groq free plan also allows only 1,000 requests a day (CLAUDE.md, Groq section): run the model probe on its own and before the burst, and report how many probe requests reached the model; add tests/pentest/reports/ to .gitignore. The ZAP image is approved (CLAUDE.md section 6). Then ask Güney for a new review.
9. Review #49 (Zeynep, REPORT.md section 9.2); you are its requested reviewer.
10. Step 5 on staging (task 7): k6 against the API (the dashboard script needs a mgr1 token and the July to September 2026 period), the ZAP baseline scan against the web app and the API, Playwright on the web app. Results and the fix-or-accept decision for each finding in REPORT.md section 6; the SonarQube results in section 8.
11. D1: the cases are in #26 (API), #42 (staff screens), #48 (database) and #56 (guest app).
12. Delete the merged branch feat/triage-groq (C7).
   Agent: the staging password comes from an environment variable; never put it in the repository, a PR, a test file, a log or a chat. A k6 burst creates thousands of requests on staging: tell Güney before the run, so he can run the seed again after it.

TEST DOCUMENT DUE TODAY, 2026-11-25 at 23:59 (course message from Tolga): the pull request of the branch test_work (#59) is tagged for Yeşim's review tonight. The PDF goes to learn.bilgi after her approval (2026-11-29). Güney drafted docs/tests/ (coverage, non-func-tests, quality) and REPORT.md section 10 in #59. Push your part as your own commits directly to the branch test_work, by 18:00. At 20:00 the content is frozen.
13. By 18:00, on test_work:
   - k6 against staging (the model probe first, then the burst), the ZAP baseline scan, and the results in docs/tests/non-func-tests/README.md (the "pending" rows).
   - Read Güney's drafts in docs/tests/ and REPORT.md (sections 1 to 8 and 10) and correct them; the report is yours.
   - If k6 does not run on your machine, tell Güney by 14:00: he runs it. If ZAP (Docker) does not run, write the reason in the ZAP section.

Later on 2026-11-25: #44's two review points are fixed in f61036a, and you approved #49, thank you. One more point on #44 before the staging run (Güney's comment on the PR): the k6 counter model_reached reads triageSource from the guest answer, but only the staff answer has it, so it would always be 0. Count the sources afterwards with a manager token through GET /requests/:id or GET /staff/requests (token from the environment, never in the file). For today it may be counted by hand; the number in docs/tests/non-func-tests/README.md must be right.

Later on 2026-11-25 (night): Güney ran k6 and ZAP against staging; the numbers and the raw outputs are in docs/tests/non-func-tests/ on test_work (bb7bdac). Please proof those rows. Two follow-ups for you:
- realtime-latency.k6.js could not measure anything: it does not speak Socket.IO. Move results/k6/realtime-socketio.k6.js into tests/load/ in #44, replacing it.
- The probe row is re-run after Güney fixes the staging Groq key (Groq answers 401 now).

Update 2026-11-25 (evening): the test document is delivered as #62 (branch test_work, reviewer Yeşim); #59 is closed. Until #62 is merged, push to test_work only to answer Yeşim's comments on your own section, and do not change docs/testing/REPORT.md or docs/tests/ in any other PR, so #62 does not get a conflict.
14. #44 waits until #62 is merged; Güney says when.
15. Review #58 (ai-usage); you are its requested reviewer.
16. Playwright on staging (step 5): the guest and staff flows on https://qrest-web-staging.onrender.com, in its own PR in tests/. axe-core for US-A11Y is a new package: ask Güney before adding it.
   Agent: the staging password and QR links come from environment variables; never in the repository, a PR or a chat.

Update 2026-11-26 (status check, also on #56): done since the last update: #44's triageSource fix (42c33ce), the Socket.IO k6 script moved into tests/load (14eb397), the run recipe (6e54a92, 2532d33), the §8 coverage note (8d57e1d), and the approval of #58, thank you. Open, due 2026-11-29:
17. D1 (task 11): the cases are in #26, #42, #48 and #56; there is no D1 test commit since 2026-11-23. Answer on #56 which cases are written and when the PR opens; if it will not be ready by 2026-11-28, tell Güney that day.
18. Playwright on staging (task 16): its own PR in tests/; say on #56 whether it has started.
19. Delete the merged branch feat/triage-groq (task 12, C7), and review #64 (Zeynep's seed change; it touches tests/nonfunctional/seed.test.js).
20. The WS_URL in the #62 run recipe (docs/tests/non-func-tests/README.md line 144) lacks /socket.io/?EIO=4&transport=websocket (Güney's comment on #62). #62 is frozen until Yeşim's review: push the one-line fix to test_work only when Güney says so.
Update 2026-11-26 (night), after Yeşim's review of #62 (changes requested, 2026-11-26 17:46). Order: #66 and #69 merged, then the #62 fixes, then Yeşim's new review; the PDF goes to learn.bilgi by 2026-11-29. Until #62 is merged, push to test_work only for Yeşim's points in your own section, as before.
Thank you for 7d1b4a0 and 3a264ce: §9.5, §4, §8, §9 header, §5 and the WS_URL are answered. On test_work, for #62:
21. §7: the note "The database-specific results are written by Zeynep in §9.2; the auth and secret results by Abed." is still there; replace it with the results or a link.
22. §4 says "The traceability matrix marks each test as unit or integration". The matrix has no such column yet, so the sentence is not true today. Güney adds the column to ci/traceability-matrix.js after #66 is merged; until then write "will mark" or drop the sentence. Note it as an E5 case in your PR comment (the agent stated a result it had not checked).
23. ZAP run instructions (README lines 147-149): the scan did not use tests/pentest/zap-baseline.sh or Docker. It ran with ZAP 2.16.1's automation framework on Java, with the plan docs/tests/non-func-tests/results/zap/zap-plan.yaml: zap.sh -cmd -autorun <path to zap-plan.yaml>. Rewrite the step that way.
24. Yeşim's active penetration test (D6), decided by Güney: (a) required: run the same baseline plan again now that the headers are fixed (#63 and the Render headers), and commit the new reports next to the old ones, so the before and after shows; (b) time-boxed to half a day: an active scan of the API on staging logged in as a staff account (token from an environment variable, never in a file). If (b) does not finish, the report says it was not done and why. Tell Güney before (b): it sends many requests to staging, and he seeds again after it.
25. #66: Güney reviews it; merge it after the Approve, before #62. #44 still waits for #62. Delete feat/triage-groq (task 12).
```

### Zeynep

```
Zeynep, your next tasks (step 4, from Issue #15). Give this message and CLAUDE.md (from main) to your agent.
Requirements to meet: A2, B3, D4, D7, E2.

The instructor noted that one member has very few commits (A2). Your work in this step goes in your own branches and pull requests, with commits under your linked GitHub account.

1. Security and database tests (D4): unique constraints (one username, one room number, one rating per request), the idempotent request creation (same room + same key = one request), no password or secret in any response.
   Works together with Abed: tests/ is his folder and he reviews your PR.
   Agent: before writing tests, tell Zeynep to contact Abed: "which files in tests/ should my security and database tests go into, and which fixtures should I use?"
2. Test cases for Abed's unit tests (D1): Abed will ask you for the cases the database must pass, with the US-* story of each. Answer him with a list.
3. Database part of the testing report (D7): what the tests check and their results.
   Waits for Abed's report skeleton docs/testing/REPORT.md. Agent: if the file is not in main yet, do this part last and tell Zeynep to ask Abed when the skeleton will be merged.
4. If a test shows that the schema must change (B3): a new Prisma migration, and the ER and class diagrams updated in the same PR.
   Agent: a schema change affects Nisanur's backend; tell Zeynep to contact Nisanur and Güney before changing the schema.

Update 2026-11-22: task 1 is done (PR #22, merged) and the report skeleton is in main (PR #28), so task 3 does not wait any more. New tasks, each in its own branch and PR. Commit in small, meaningful steps (for example the test file, then the report section), each under your own GitHub account.
5. Consistency test (D4, B3): components.md section 5.1 promises "a consistency test compares, for each request, every column with the matching history record" (firstAssignedAt, startedAt, completedAt, cancelledAt against RequestHistory). It does not exist yet. Write it for requests driven through the API (claim, start, complete, cancel), not only for fixture rows.
   Works together with Abed: tests/ is his folder and he reviews; same agreement as for PR #22.
6. Database part of the testing report (D7): section 9.2 of docs/testing/REPORT.md: what PR #22 and the consistency test check, and their results.
7. Dashboard index at scale (D3, B3): a seed option that creates about 10,000 requests with their history, so the index RequestHistory(requestId, newStatus, createdAt) can be checked against D-DASH-4 (2 s for 10,000 requests). Measure /dashboard/metrics locally and write the result into 9.2. Abed's k6 test on staging uses the same data later.
   Agent: the seed is in apps/api/prisma/ (your folder). Tell Zeynep to contact Abed: "the large seed option is ready, this is how to run it" when it is merged.
8. Test cases for D1: open an issue for Abed with the database cases and the US-* story of each, as Nisanur did for the API in #26. PR #22 already has the list; the consistency test adds to it.
9. Reviews: review the PRs that touch the schema, the seed or the database tests (for example Abed's or Nisanur's). Comment on the PR, not in chat.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).

Update 2026-11-23:
10. Seed passwords for staging (B5, B6, D6): the seed writes fixed passwords (pw-admin, pw-mgr, ...) that anyone who reads the repository knows, and staging is on the internet. Keep them for local and CI runs. When SEED_PASSWORD is set, use it for every seeded account instead. Add a production mode with no demo data that creates only one admin account from ADMIN_USERNAME and ADMIN_PASSWORD. Put the variable names (empty) in apps/api/.env.example, and write the change in REPORT.md section 9.2.
   Agent: the tests and CI use the fixed passwords; with SEED_PASSWORD unset nothing may change for them. Never put a real password in the repository or in chat. Güney sets the values in the hosting secrets.

Update 2026-11-23 (evening): staging is being set up (API on Render, database on Neon, photos on Tigris), and the testing artifacts are due 2026-11-29. Tasks 5 to 10 are still open; there is no PR from you since #22. Two of them now block others:
- Task 10 (SEED_PASSWORD) first: without it the staging database has no demo data, and Abed's tests and the P1 demo have nothing to use.
- Task 7 (about 10,000 requests) second: Abed's k6 run on staging (D3) needs it.
  Agent: the seed must run unchanged against the staging database: every value it needs (SEED_PASSWORD, the size option, DATABASE_URL) comes from the environment. Güney runs it on staging; Zeynep never needs the staging address or password.
Then 5, 6, 8 and 9. Open a PR as soon as one task is done, not one PR for all; small PRs under your own account are also the answer to the instructor's note on commits (A2).

Update 2026-11-25: #45, #46 and #47 are merged, thank you. Güney ran your seed on staging (SEED_PASSWORD, SEED_REQUESTS=10000) and it worked as written. Staging is live and seeded: web app https://qrest-web-staging.onrender.com (staff log-in at /staff), API https://qrest-api-staging.onrender.com. The web app moved from Cloudflare Pages to a Render static site (Design Report decision 11), so the pages.dev addresses above no longer work. Demo accounts admin1, mgr1, hkA, hkB, techA share one password; Güney sends it privately. The API sleeps after 15 minutes without traffic: open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} first.
- #49 waits for Abed's review; push his fixes as new commits, then merge after his Approve.
- Remaining: task 9 (review the PRs that touch the schema, the seed or the database tests) and your parts of the presentation: P3 with Nisanur (data model), P4 with Abed (database tests).

TEST DOCUMENT DUE TODAY, 2026-11-25 at 23:59 (course message from Tolga): the pull request of the branch test_work (#59) is tagged for Yeşim's review tonight. The PDF goes to learn.bilgi after her approval (2026-11-29). Güney drafted docs/tests/ (coverage, non-func-tests, quality) and REPORT.md section 10 in #59. Push your part as your own commits directly to the branch test_work, by 18:00. At 20:00 the content is frozen.
- Section 9.2: if #49 is not merged by 16:00, push its 9.2 text to test_work yourself.

Later on 2026-11-25: Abed approved #49. Merge it now (merge commit, delete the branch); its section 9.2 then reaches main, and Güney brings main into test_work at 20:00.

Update 2026-11-25 (evening): the test document is delivered as #62 (branch test_work, reviewer Yeşim); #59 is closed. Until #62 is merged, push to test_work only to answer Yeşim's comments on your own section, and do not change docs/testing/REPORT.md or docs/tests/ in any other PR, so #62 does not get a conflict.
11. Seed: the English category names are the seed keys (housekeeping, roomService, technical), because the seed writes the key into nameEN (Nehir's finding, REPORT 9.3). Write the English names into nameEN, in your own PR; check the tests and fixtures that read the category names. Güney seeds staging again after the merge.

Update 2026-11-26: #64 (task 11) is open, thank you. It has no reviewer yet and it changes tests/nonfunctional/seed.test.js, which is in Abed's folder: request Abed's review and merge after his Approve, with CI green. Güney seeds staging again after the merge.
Update 2026-11-26 (night), after Yeşim's review of #62 (changes requested, 2026-11-26 17:46). Order: #66 and #69 merged, then the #62 fixes, then Yeşim's new review; the PDF goes to learn.bilgi by 2026-11-29. Until #62 is merged, push to test_work only for Yeşim's points in your own section, as before.
12. Güney accepts your text for the §10 dashboard-scale row (your #62 comment, 2026-11-26 20:02). Push it to test_work as one commit that changes only that cell; it answers two of Yeşim's points (the index contradiction and the 6-second result).
13. Presentation: P3 with Nisanur (data model) and P4 with Abed (database tests).
```

### Nisanur

```
Nisanur, your next tasks (step 4, from Issue #15). Give this message and CLAUDE.md (from main) to your agent.
Requirements to meet: B2, C8, D7, E2; as team contact, Issue #15.

1. README (C8, B2): a section on the architecture (modules, real-time, data flow; link components.md and the diagrams) and a section on the API (routes, auth, error codes; the source of truth stays components.md).
   Shared file: README.md. Güney writes the deployment section and the live link in the same file. Keep to your two sections.
   Agent: before the PR, rebase on main; if README.md changed there, keep both.
2. Test cases for Abed's unit tests (D1): Abed will ask you for the cases the API must pass, with the US-* story of each. Answer him with a list.
3. Backend part of the testing report (D7): what the API tests cover and the open points (token after deactivation, CORS).
   Waits for Abed's report skeleton docs/testing/REPORT.md. Agent: if it is not in main yet, do this part last and tell Nisanur to ask Abed when it will be merged.
4. As team contact: keep Issue #15 current. Tick a box only with evidence (file, PR or commit) in a comment. You wait for the others' PRs to be merged before ticking their items.
5. Nehir and Azra switch to the real API in this step. If they find an API bug, they contact you. Fix it in your own PR.

Update 2026-11-22: task 2 is done as issue #26 (API cases for D1). Two follow-ups:
6. Keep #26 current (D1): when an API change adds behaviour, add its case and US-* story to #26. Now: the triage call on request creation from #30 (the suggestion is stored, the guest's category is kept, the guest answer does not wait for the model).
7. Rebase #30 on main (it conflicts since #29 was merged) and check that ci/expected-failures.json ends with 4 entries.

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).

Update 2026-11-23:
8. Slow QR PDF (B2, D3): POST /admin/rooms/qr.pdf for two rooms takes about 2.7 s in CI, and 5.4 s on a busy runner, so US-ADMIN-04 4.2 failed on main once (5 s test limit, run 45067630955 after #31). Find where the time goes (QR images, fonts, PDF library) and make it fast; do not raise the test timeout. Tell Abed what you found.
9. Photo storage on Tigris instead of Cloudflare R2 (B4, B6, F1, E2; urgent, staging waits for it). Decided by Güney on 2026-11-23: Cloudflare asks for an R2 subscription with a payment method, which conflicts with D-CICD-6; Tigris is S3-compatible and has a free allowance with no card (5 GB, free egress, EU region). Decision in CLAUDE.md section 1.
   - Rename to provider-neutral names: R2StorageService becomes S3StorageService (file s3-storage.service.ts), r2Settings() becomes s3Settings(), R2Settings becomes S3Settings.
   - Settings: S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET replace R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, in REQUIRED_IN_PRODUCTION too. The client takes its endpoint from S3_ENDPOINT (Tigris: https://t3.storage.dev) instead of building the R2 address from the account id; region stays "auto". Keep the rule "none set: local disk; some set: stop the start-up". Production must still refuse to start without them.
   - Update components.md (the secrets row and every R2 name; you own it), architecture.puml and its PNG if it names R2, the storage comments, apps/api/.env.example, and your README sections if they name R2. Güney updates deployment.puml, the charter and his README section in #39.
   - Tests: no test reads the R2 names; the whole suite must stay as it is. Add a unit-level check only if Abed agrees.
   - Order: your PR is merged before #39, because the staging service will get only the S3_* settings and refuses to start without the names it expects. Reviewer: Güney.
   Agent: do not add a package; @aws-sdk/client-s3 already speaks to any S3-compatible endpoint. If Tigris needs forcePathStyle or another client option, check it in Tigris's own documentation and say so in the PR.

Update 2026-11-23 (evening): #26 and the #30 rebase are done, thank you. Order now:
10. Task 9 first; staging waits for it. The staging service already runs on Render and stops at start-up with "Missing required setting(s) in production: R2_ACCOUNT_ID, ..." because it has only the S3_* settings. When your PR is merged, it starts.
11. Review #39 (Güney's deployment: Dockerfile, deploy jobs, Render, Tigris in the documents). Comment on the PR; Approve if it is right. Merge order: #36, your task 9 PR, then #39. Write "merge after <your PR>" in the approval.
12. #30: Güney reviews and approves it; then you merge it yourself (CLAUDE.md section 3).
13. Nehir's #40 and Azra's #41 call your API. If they report a difference from components.md, fix it in your own PR.

Later the same evening: Güney approved #30; merge it now (merge commit, delete the branch). #39 also edits ci/expected-failures.json; if #30 is merged first, Güney rebases #39.

Update 2026-11-25: #50, #51, #53, #54 and #55 are merged, thank you. Staging is live and seeded: web app https://qrest-web-staging.onrender.com (staff log-in at /staff), API https://qrest-api-staging.onrender.com. The web app moved from Cloudflare Pages to a Render static site (Design Report decision 11), so the pages.dev addresses above no longer work. Demo accounts admin1, mgr1, hkA, hkB, techA share one password; Güney sends it privately. The API sleeps after 15 minutes without traffic: open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} first. The move to Render follows your report that pages.dev did not open on your network.
14. Review #57 (web app on a Render static site: ci.yml, ci/deploy-render.sh, the API's PUBLIC_GUEST_BASE_URL). Approve it if it is right; Güney merges it.
15. Photo upload on staging (Tigris), with the room 101 link Güney sent you: create a request with a photo, then open it as hkA. If the upload fails with a checksum or signature error, the fix is requestChecksumCalculation: 'WHEN_REQUIRED' in s3-storage.service.ts, in your own PR. Write the result in #51 or in a Bug issue.
16. As team contact: when #57 is merged and its deploy is green, tick B4 (staging), C1 and C8 in Issue #15 with the evidence Güney posts there.

TEST DOCUMENT DUE TODAY, 2026-11-25 at 23:59 (course message from Tolga): the pull request of the branch test_work (#59) is tagged for Yeşim's review tonight. The PDF goes to learn.bilgi after her approval (2026-11-29). Güney drafted docs/tests/ (coverage, non-func-tests, quality) and REPORT.md section 10 in #59. Push your part as your own commits directly to the branch test_work, by 18:00. At 20:00 the content is frozen.
17. If you can, read docs/tests/ on test_work before 18:00 and comment on #59 (your section 9.1 is already in).

Later on 2026-11-25 (night): the ZAP scan on staging found missing security headers on the API, all low risk (docs/tests/non-func-tests/README.md on test_work): X-Powered-By: Express, no X-Content-Type-Options, no Strict-Transport-Security. In your own PR, after the test delivery: app.disable('x-powered-by') and the two headers in main.ts, with no new package (helmet would need Güney's approval).

Update 2026-11-25 (evening): the test document is delivered as #62 (branch test_work, reviewer Yeşim); #59 is closed. Until #62 is merged, push to test_work only to answer Yeşim's comments on your own section, and do not change docs/testing/REPORT.md or docs/tests/ in any other PR, so #62 does not get a conflict.
18. The API security headers (ZAP) can start now, in your own PR: app.disable('x-powered-by'), X-Content-Type-Options: nosniff and Strict-Transport-Security in main.ts, no new package.
19. Issue #15: #57 and #61 are merged and deploy-staging is green (run 45615793413). Tick B4 and C8 with evidence. Leave C1 open: the production deploy runs only with the first v* tag; say "staging done" in the comment.

Update 2026-11-26: #63 (task 18) and the B4/C8 comment in Issue #15 (task 19) are done, thank you. #63 waits for Güney's review; nothing else is open for you before the presentation (P3 with Zeynep).
Update 2026-11-26 (night), after Yeşim's review of #62 (changes requested, 2026-11-26 17:46). Order: #66 and #69 merged, then the #62 fixes, then Yeşim's new review; the PDF goes to learn.bilgi by 2026-11-29. Until #62 is merged, push to test_work only for Yeşim's points in your own section, as before.
20. When #62, #65 and #66 are merged: tick D1, D3, D4, D6, D7 and E3 in Issue #15 with evidence (PR and commit), one comment. C1 waits for the first v* tag (production).
21. As team contact, before the submission: check that every PR since step 4 has its "How the AI agent was used" note (E2); list the ones without it in Issue #15, so their authors add it.
22. Presentation: P3 with Zeynep (modules, real-time, key decisions).
```

### Nehir

```
Nehir, your next task (step 4). Give this message and CLAUDE.md (from main) to your agent.
Requirements to meet: B1, D7, E2, F1; prepare P1 with Azra.

1. Switch the guest app from the mocks to the real API (B1): VITE_USE_MOCKS off, VITE_API_URL set, and the live status over the guest SSE stream GET /g/:qrToken/stream (request.updated { id, status }). This does not wait for anyone: run the API locally (README, "Run it").
2. Check every guest flow against the API: create (201 and the repeat 200), list, read, photo, cancel, rate ({ score }), invalid token (401).
   Agent: if the API answers differently from components.md, do not work around it in the web app; tell Nehir to contact Nisanur with the route, the request and the answer.
   CORS (PR #23): the API allows only http://localhost:5173 locally. Open the app there, not at 127.0.0.1 or another port. Set server: { port: 5173, strictPort: true } in apps/web/vite.config.ts so Vite stops instead of moving to 5174 (shared file with Azra; one of you does it).
3. Shared files with Azra: apps/web/src/App.tsx and apps/web/src/locales/en.json, tr.json. Keep PRs small and rebase on main before each one.
   Agent: before changing App.tsx, tell Nehir to contact Azra: "I am changing App.tsx / the locale files; are you changing them too?"
4. If a flow differs from its sequence diagram, update the diagram in the same PR (F1).
5. Test cases for Abed's unit tests (D1): Abed will ask you for the cases of the guest app. Answer him with a list.
6. Guest part of the testing report (D7). Waits for Abed's report skeleton docs/testing/REPORT.md.
7. With Azra: the use-case walkthrough for the presentation (P1). Waits for Güney's staging deployment, because the demo runs on the deployed app. Prepare the script now; rehearse on staging when Güney says it is ready.

Update 2026-11-22: Abed's report skeleton is in main (PR #28), so the report part (task 6, section 9.3) does not wait any more. The D1 cases (task 5) now go in an issue, not in chat:
- Open an issue for Abed with the test cases of the guest app, one line each with its US-* story and the expected result, as Nisanur did for the API in #26.
- Agent: the web app has no unit-test runner. Do not add one (Vitest or other) without Güney's approval (CLAUDE.md section 6). The cases are checked by the acceptance tests and by Abed's Playwright run on staging (step 5).

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).
Update 2026-11-23 (evening): #40 is open with green CI; Güney reviews it. Push the fixes as new commits on your branch after the review; you merge after the Approve (CLAUDE.md section 3).
8. The D1 issue (task 5) is still missing: open it for Abed, as Azra did in #42.
9. P1 rehearsal on staging:
   Staging addresses (not live yet; expected about 2026-11-25): API https://qrest-api-staging.onrender.com, web app https://staging.qrest-bn9.pages.dev. Güney says in the group when they answer.
   The staging API runs on Render's free plan: it sleeps after 15 minutes without traffic and needs about a minute to wake. Open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} before you use or test it.
   The web app on staging is built with the staging API address (VITE_API_URL), so nothing changes in your code.

Later the same evening: Güney's review is on #40 (comment, not yet approved). Before merging:
- Run the app against the real API locally and write the result in the PR and in section 9.3 (B1).
- The timeline reads firstAssignedAt, which the guest answer does not have; drop it or ask Nisanur and Güney to add it to the guest view.
- When the SSE stream is closed (401), show the invalid-room or "connection lost" state instead of "reconnecting" forever.
Push the fixes as new commits and ask Güney for a new review.

Update 2026-11-25: Staging is live and seeded: web app https://qrest-web-staging.onrender.com (staff log-in at /staff), API https://qrest-api-staging.onrender.com. The web app moved from Cloudflare Pages to a Render static site (Design Report decision 11), so the pages.dev addresses above no longer work. Demo accounts admin1, mgr1, hkA, hkB, techA share one password; Güney sends it privately. The API sleeps after 15 minutes without traffic: open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} first. Your D1 issue #56 is open, thank you. #40 was rebased, but the review points are still open and section 9.3 of the report is still empty. Due 2026-11-29:
10. #40: run the guest app against the real API, locally or on staging with the room QR link Güney sends you, and write the result in the PR and in section 9.3 (B1). Also the two other review points (firstAssignedAt; the SSE stream closed with 401). Push the fixes as new commits and ask Güney for a new review.
11. P1 rehearsal on staging with Azra.
   Agent: a QR link is a room's access key; never put it in the repository, a PR or a chat.

TEST DOCUMENT DUE TODAY, 2026-11-25 at 23:59 (course message from Tolga): the pull request of the branch test_work (#59) is tagged for Yeşim's review tonight. The PDF goes to learn.bilgi after her approval (2026-11-29). Güney drafted docs/tests/ (coverage, non-func-tests, quality) and REPORT.md section 10 in #59. Push your part as your own commits directly to the branch test_work, by 18:00. At 20:00 the content is frozen.
12. Section 9.3 (guest app) by 18:00, on test_work: what was checked (the real API, the contract, the manual runs), the US-* stories and the results. It is the only empty module section of the report.

Update 2026-11-25 (evening): the test document is delivered as #62 (branch test_work, reviewer Yeşim); #59 is closed. Until #62 is merged, push to test_work only to answer Yeşim's comments on your own section, and do not change docs/testing/REPORT.md or docs/tests/ in any other PR, so #62 does not get a conflict.
13. #40 is approved (Güney, 2026-11-25 evening). Merge it now (merge commit, delete the branch); it closes step 4 (B1). Two small points from the review: update the two outdated lines of the PR description ("remain unverified", and #59 for 9.3, now #62). After the deploy, open a room link on staging once.
14. SonarQube issues 1 to 3 in GuestApp.tsx and routes.tsx (docs/tests/quality/README.md): the Math.random fallback and the two promises. In #40 or in a small follow-up PR; only code, not the report.
15. P1 rehearsal on staging with Azra, after #40 is merged and deployed.

Update 2026-11-26 (also on #40): #40 is approved but not merged yet, and the P1 rehearsal and the staging guest app wait for it. Now, in this order: task 13 (update the two outdated lines of the description, merge, delete the branch, open a room link on staging once after the deploy), then task 14 (SonarQube issues 1 to 3 in a small follow-up PR), then task 15 (P1 rehearsal with Azra). Later the same day: you merged #40 and it is deployed, thank you; an invalid room link on staging now shows "This room link is invalid". The staging password is changed; Güney sends you the new one privately. main is now protected: a pull request needs 1 Approve and green CI, and a new commit after the Approve dismisses it.
Update 2026-11-26 (night), after Yeşim's review of #62 (changes requested, 2026-11-26 17:46). Order: #66 and #69 merged, then the #62 fixes, then Yeşim's new review; the PDF goes to learn.bilgi by 2026-11-29. Until #62 is merged, push to test_work only for Yeşim's points in your own section, as before.
16. #62: §9.3 still says #40 is "open at the time of writing" (line 573 on test_work). Change it to merged on 2026-11-26 and deployed to staging, as one commit on test_work.
17. #69 (SonarQube 1 to 3): Güney reviews it; merge after the Approve, before #62, because #62 links it.
18. #67 with Azra (P1 walkthrough): Güney reviews it; Azra merges after the Approve. Then the P1 rehearsal on staging with the new password Güney sends you privately.
```

### Azra

```
Azra, your next task (step 4). Give this message and CLAUDE.md (from main) to your agent.
Requirements to meet: B1, D7, E2, F1; prepare P1 with Nehir.

1. Switch the staff, manager and admin screens from the mocks to the real API and Socket.IO /staff (B1). This does not wait for anyone: run the API locally (README, "Run it").
2. Two differences the backend PR #13 listed: the QR PDF body is { roomNumbers }, and the dashboard filter is ?categoryId=&staffId=.
3. Then switch staff/errors.ts to ApiErrorCode from @qrest/shared and drop the code that reads both field forms.
   Agent: if the API answers differently from components.md, do not work around it in the web app; tell Azra to contact Nisanur with the route, the request and the answer.
   CORS (PR #23): the API allows only http://localhost:5173 locally. Open the app there, not at 127.0.0.1 or another port. Set server: { port: 5173, strictPort: true } in apps/web/vite.config.ts so Vite stops instead of moving to 5174 (shared file with Nehir; one of you does it).
4. Shared files with Nehir: apps/web/src/App.tsx and apps/web/src/locales/en.json, tr.json. Keep PRs small and rebase on main before each one.
   Agent: before changing App.tsx, tell Azra to contact Nehir: "I am changing App.tsx / the locale files; are you changing them too?"
5. If a flow differs from its sequence diagram, update the diagram in the same PR (F1).
6. Test cases for Abed's unit tests (D1): Abed will ask you for the cases of the staff screens. Answer him with a list.
7. Staff screens part of the testing report (D7). Waits for Abed's report skeleton docs/testing/REPORT.md.
8. With Nehir: the use-case walkthrough for the presentation (P1). Waits for Güney's staging deployment, because the demo runs on the deployed app. Prepare the script now; rehearse on staging when Güney says it is ready.

Update 2026-11-22: Abed's report skeleton is in main (PR #28), so the report part (task 7, section 9.4) does not wait any more. The D1 cases (task 6) now go in an issue, not in chat:
- Open an issue for Abed with the test cases of the staff, manager and admin screens, one line each with its US-* story and the expected result, as Nisanur did for the API in #26.
- Agent: the web app has no unit-test runner. Do not add one (Vitest or other) without Güney's approval (CLAUDE.md section 6). The cases are checked by the acceptance tests and by Abed's Playwright run on staging (step 5).

Each PR: links #15 and lists the IDs it meets, says how the agent was used (E2).

Update 2026-11-23 (evening): #41 (real API) and #43 (report 9.4) are open with green CI, and the D1 cases are in #42, thank you. Güney reviews both PRs. Push the fixes as new commits after the review; you merge after the Approve, #41 first, then #43 (CLAUDE.md section 3).
9. P1 rehearsal on staging, with Nehir:
   Staging addresses (not live yet; expected about 2026-11-25): API https://qrest-api-staging.onrender.com, web app https://staging.qrest-bn9.pages.dev. Güney says in the group when they answer.
   The staging API runs on Render's free plan: it sleeps after 15 minutes without traffic and needs about a minute to wake. Open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} before you use or test it.
   The staff accounts on staging use the passwords from Zeynep's task 10; Güney gives them to you privately, never in the group chat.

Later the same evening: Güney's reviews are on #41 and #43, and a comment is on #42. Before merging:
- #41: run the three real-API checklists yourself and tick them (B1); handle 409 HAS_OPEN_REQUESTS on the category page with its own sentence and the rooms from openRequests.
- #43: fill the "Manual run against the real API" row with your result; axe-core needs Güney's approval or "if approved".
Push the fixes as new commits and ask Güney for a new review.

Update 2026-11-25: #41 and #43 are merged, thank you. Staging is live and seeded: web app https://qrest-web-staging.onrender.com (staff log-in at /staff), API https://qrest-api-staging.onrender.com. The web app moved from Cloudflare Pages to a Render static site (Design Report decision 11), so the pages.dev addresses above no longer work. Demo accounts admin1, mgr1, hkA, hkB, techA share one password; Güney sends it privately. The API sleeps after 15 minutes without traffic: open https://qrest-api-staging.onrender.com/health and wait for {"status":"ok"} first.
- Task 9 (P1 rehearsal with Nehir) can start now on the live staging: log in as hkA, mgr1 and admin1 and go through your flows on the deployed app. Anything that differs from your local run goes into a Bug issue (the Bug form exists since #52).
10. Keep #42 current if a staff-screen behaviour changes.

TEST DOCUMENT DUE TODAY, 2026-11-25 at 23:59 (course message from Tolga): the pull request of the branch test_work (#59) is tagged for Yeşim's review tonight. The PDF goes to learn.bilgi after her approval (2026-11-29). Güney drafted docs/tests/ (coverage, non-func-tests, quality) and REPORT.md section 10 in #59. Push your part as your own commits directly to the branch test_work, by 18:00. At 20:00 the content is frozen.
11. Section 9.4 is already in, thank you. If you can, read docs/tests/quality/README.md (SonarQube issues 8 and 9 are in your screens) and comment on #59 before 18:00.

Update 2026-11-25 (evening): the test document is delivered as #62 (branch test_work, reviewer Yeşim); #59 is closed. Until #62 is merged, push to test_work only to answer Yeşim's comments on your own section, and do not change docs/testing/REPORT.md or docs/tests/ in any other PR, so #62 does not get a conflict.
12. P1 rehearsal on staging with Nehir, after #40 is merged and deployed. Güney seeds staging again before it and sends the new password privately.

Update 2026-11-26: nothing new; task 12 (P1 rehearsal with Nehir) starts when #40 is merged and deployed. Güney sends the new staging password privately before it. Later the same day: #40 is merged and deployed, and the staging password is changed; Güney sends you the new one privately, so the rehearsal can start.
Update 2026-11-26 (night), after Yeşim's review of #62 (changes requested, 2026-11-26 17:46). Order: #66 and #69 merged, then the #62 fixes, then Yeşim's new review; the PDF goes to learn.bilgi by 2026-11-29. Until #62 is merged, push to test_work only for Yeşim's points in your own section, as before.
13. #67 (P1 walkthrough, with Nehir): Güney reviews it; you merge after the Approve.
14. P1 rehearsal on staging with Nehir. The staging password changed on 2026-11-26; Güney sends you the new one privately. The categories now show their English names (#64, after Güney seeds staging again).
```

### Güney (own tasks, for the record)

```
1. Step 4: staging deployment and deploy jobs in CI (B4, C1, B6); the live link and deployment notes in the README (C8).
   Others wait for it: Abed (step 5 tests), Nehir and Azra (demo). When staging is ready, tell Abed, Nehir and Azra the URL.
   Shared files: ci.yml with Abed (coverage), README.md with Nisanur (architecture and API).
2. Answer Abed about SonarQube (D5) when he sends the license check.
3. Step 5, after the deployment: the AI pipeline document (E3) and the milestone tag (C3).
4. Step 6, before the submission: clean repository, final tag, zip on learn.bilgi (C7, G1); presentation workflow part (P2) and the rehearsal (P5).

Update 2026-11-23 (evening): staging accounts and secrets are set (Cloudflare Pages qrest, Neon qrest-staging, Tigris qrest-photos-staging, Render qrest-api-staging; GitHub secrets and variables). PR #39 holds the deployment. Next: merge #36 and #38; review #30, #40, #41, #43; after Nisanur's task 9 and #39, switch the Render service branch to main, run the staging seed, and give Abed, Nehir and Azra the staging logins privately. Production resources before the first v* tag.

Update 2026-11-25: #39 is merged; staging is live and seeded (SEED_PASSWORD, SEED_REQUESTS=10000). The web app is a Render static site (decision 11, #57, reviewer Nisanur). Next: merge #57; delete the Cloudflare secrets, token and Pages project; post the evidence for B4, C1 and C8 in Issue #15; the ai-usage PR is #58 (reviewer Abed); the AI pipeline document (E3); production resources before the first v* tag.
TEST DOCUMENT DUE TODAY, 2026-11-25 at 23:59 (#59, branch test_work): drafted docs/tests/ and REPORT.md section 10. At 14:00, if Abed cannot run k6, install k6 (approved) and run it; at 20:00 freeze the content, merge main into test_work, build the matrix again; about 23:00 mark #59 ready for review and add Yeşim as reviewer. After her approval: the PDF on learn.bilgi by 2026-11-29, with the images inside the PDF.

Update 2026-11-25 (evening): the test document is delivered as #62 (branch test_work, reviewer Yeşim); #59 is closed. Merge it after Yeşim's approval; until then, no change to docs/testing/REPORT.md or docs/tests/ in any other PR, so #62 does not get a conflict. Then the PDF on learn.bilgi by 2026-11-29, and Nisanur ticks D1, D3, D4, D6 and D7.
#57, #61, #60 and #49 are merged; the photo upload works on staging (three causes, REPORT 9.1). Done the same evening: #40 approved; Content-Security-Policy and X-Frame-Options: DENY on the Render static site; the old Tigris key qrest-api-staging-2 and the unused Groq key qrest-staging deleted; the Cloudflare secrets and variable deleted from GitHub; the AI pipeline document (E3) drafted on the branch docs/ai-pipeline. Later (not urgent): the Cloudflare Pages project and token, the Tigris key qrest-api-staging-3; change the staging password and seed again before the rehearsal (it was pasted into an AI tool by mistake); the E3 pull request; production resources before the first v* tag (C1, C3).

Update 2026-11-26: status check posted on #40 (Nehir: merge it), #64 (Zeynep: request Abed's review) and #56 (Abed: D1 and Playwright). Next for Güney: give #63 its Approve (review comment posted 2026-11-26, no changes needed); approve #44, which is merged after #62, not before (it changes docs/testing/REPORT.md; correction posted on #44 and #62); decide when Abed may push the WS_URL fix to test_work. The E3 document is now #65 (branch docs/ai-pipeline, reviewer Nisanur). #58 got a commit after Abed's Approve; his review is requested again.
Later on 2026-11-26: the staging password is changed (the old one was pasted into an AI tool by mistake). The demo seed ran once against qrest-staging with a new SEED_PASSWORD and no SEED_REQUESTS; the seed upserts the five demo accounts, so only their password hashes changed, and the 10,000 requests stay. Güney logged in with the new password. Tokens issued before the change stay valid until they expire. The new password goes to Nehir and Azra privately; after #64 is merged, the seed runs again with the same SEED_PASSWORD. main is protected since the same day (CLAUDE.md section 3).
Update 2026-11-26 (night), plan after Yeşim's review of #62:
1. Now: review and approve #66 (Abed) and #69 (Nehir), #67 (Azra and Nehir); approve #44 (merged after #62); merge #58 and #65; seed staging again after #64 (same SEED_PASSWORD, no SEED_REQUESTS).
2. 2026-11-27, #62, own sections: §1 k6 count (decide whether scripts (3) or runs (4) are counted and say which); the ZAP rows in docs/tests/non-func-tests/README.md marked fixed (2 medium on the web app: CSP and X-Frame-Options on the Render static site, 2026-11-25; 3 low on the API: #63); the #69 link in docs/tests/quality/README.md; after #66, the unit/integration column in ci/traceability-matrix.js and the matrix rebuilt. Zeynep changes the §10 dashboard row (her text accepted); Abed rewrites the ZAP run step and reruns the baseline (decided: rerun required, active scan time-boxed to half a day). Then ask Yeşim for a new review.
3. After Yeşim's approval: merge #62; the PDF with its images on learn.bilgi by 2026-11-29; Abed merges #44; Nisanur ticks the D items and E3.
4. 2026-11-28 at the latest: production resources (Render qrest-api-production, Neon qrest-production, Tigris bucket, Groq production key in Render) and the tag v1.0.0 (C1, C3); README live link; delete merged branches and decide on screenshots/staff-screens (C7); zip of the final tag on learn.bilgi by 2026-11-30 (G1).
5. Presentation: ask for the date; own part P2 (material in #65); set the rehearsal day (P5).
Done 2026-11-27: #69 approved; #67 approved (optional points: the lowercase-names question is outdated after #64, one joint timed table, an answer on QR rotation); #66 changes requested (its case numbers are #26's, so the matrix files the 19 tests under no scenario; rename to the story's scenario numbers); #44 approved (merge after #62); #65 merged (E3). On test_work: the ZAP alerts marked fixed with the curl check, SonarQube 1 to 3 linked to #69, the k6 count (3 scripts in 6 runs) (bc6f86b); the unit/integration column in the traceability matrix, read from each test file's require() calls (9952b38; rebuild after #66). README: #70 (branch protection wording, reviewer Nisanur). Still open for Güney: seed staging again after #64; Yeşim's new review once Zeynep (§10), Nehir (§9.3) and Abed (baseline rerun, active scan) have pushed; production and v1.0.0; the PDF; the presentation date.
```
