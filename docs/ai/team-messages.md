# Team task messages

The task messages Güney sends to each team member. Each block is self-contained,
because each person gives it to their own AI coding agent together with
[CLAUDE.md](../../CLAUDE.md). The requirement IDs (A1, B4, D7, ...) are the rows of its
table "Instructor's requirements (Issue #15)".

This file holds only the **current** round. The earlier rounds (step 4 of the code phase,
2026-11-22 to 2026-11-27, quoted in [ai-pipeline.md](ai-pipeline.md) section 2.5) are in
the git history: `git show 7551044:docs/ai/team-messages.md`. This file and `CLAUDE.md`
are changed on the branch `ai-usage` and reach `main` only through a pull request.

How to use a block: give the whole block and `CLAUDE.md` to your agent. Agents cannot
message each other; where a block says "contact", the agent stops and tells you whom to
contact and what to ask.

---

## Final round (2026-11-27, evening): test document, code delivery, presentation

This section lists only the work that is still open. Finished work is not repeated here;
it is in the pull requests and in the git history of this file.

**Deadlines.** Software Testing Report (#62) approved by Yeşim and its PDF on learn.bilgi
by **2026-11-29**. Production and the tag `v1.0.0` by **2026-11-28**. Code zip of the final
tag on learn.bilgi by **2026-11-30**. Presentation: date not announced yet (01-02.12 or 08-09.12).

**Rules for every task in this round.**
- `main` is protected since 2026-11-26: a pull request needs **one Approve** from someone
  else and green CI (`test`, `secret-scan`, `static-analysis`, `docker-build`). A commit
  pushed after the Approve **dismisses it**: ask the reviewer again. The author merges
  (merge commit, then delete the branch).
- Until #62 is merged, push nothing to `test_work`: Yeşim is reviewing it again. If she asks
  for a change in your section, push one commit for it. Change `docs/testing/REPORT.md` and
  `docs/tests/` in no other PR.
- The staging password changed on 2026-11-26; Güney sends it privately. A password, token
  or room link goes into no file, PR, screenshot, chat or AI tool.
- Every PR links #15 with its IDs, says how the agent was used (E2) and notes any agent
  mistake a person caught (E5).

### Done since the afternoon version

- Test document: A1 (Güney, `de7e091`) and A2 (Abed, `3e1265d`) are on `test_work`; Yeşim
  was asked for a new review of #62 with a table of every point (A3). The #62 description was
  brought up to date with the report.
- Code delivery: #75 (triage fallback with the English category names) is merged and deployed
  to staging (B1, B2). The branches `feat/triage-groq`, `test/d1-unit-tests` and
  `fix/triage-category-names` are deleted.
- Side work: #73, #74 (QR rotation answer) and #76 (notices follow the language switch) are
  merged, and so are #72 (photo control), #77 (API documents) and #78 (P1 from the admin window).
- E2 notes: Abed's #34 and #66 are done.

### Who still gets a message here

Only the people with code work still open have a block below: Abed (#44) and Nehir (the
photo-bucket diagram).
Zeynep, Nisanur and Azra have no code work left. Their remaining steps (merging their approved
documentation PRs, the Issue #15 ticks, the presentation parts and the rehearsal) are in the
table and are passed on in the team chat.

### Three chains of work

The open work forms three chains. A step starts only when the steps it waits for are done.

- **Chain A, test document (D1-D8, due 2026-11-29):** Yeşim's new review of #62, then the
  merge and the PDF (A4), then what waits for the merge (A5, A6). Why this order:
  `REPORT.md` may change in no other PR until #62 is merged, so #44 and the Issue #15 ticks
  come after it.
- **Chain B, code delivery (B4, C1, C3, C7, G1, due 2026-11-28 and 2026-11-30):** the triage
  fix is in `main`; version 1.0.0 (#79) comes first, then production and `v1.0.0` (B3); then the final tag and
  the zip (B5). The zip is made from the **last** tag of `main`. If #62 or #44 is merged after
  `v1.0.0`, Güney tags `v1.0.1` after them and zips that tag, so the zip contains the test
  document.
- **Chain C, presentation (P1-P5):** the P1 rehearsal on staging (C1) can start now; the
  presentation parts and the full rehearsal (C3) wait for the date.

Side work with no chain: Güney's E2 notes (S1); Nehir's diagram (S3).

### Order: who waits for whom

| # | Step | Who | Waits for | Why it waits | Unblocks |
|---|---|---|---|---|---|
| A4 | Merge #62; PDF with its images on learn.bilgi | Güney | Yeşim's Approve (asked 2026-11-27) | the protection rule needs her Approve | A5, A6, B5 |
| A5 | Merge `main` into #44, fix the `REPORT.md` conflict, merge #44 | Abed | A4 | `REPORT.md` is locked to #62 until then | B5 |
| A6 | Tick D1, D3, D4, D6, D7 (and E3) in Issue #15 with evidence | Nisanur | A4 | the evidence is the merged document | — |
| B2 | Version 1.0.0 in every `package.json` and the README row (#79); production links added, then Approve by Nisanur or Abed | Güney | the production services exist (for their links) | a commit after the Approve dismisses it | B3 |
| B3 | Production resources and secrets, tag `v1.0.0` on the #79 merge commit with its release, `/health` on production | Güney | B2 (by 2026-11-28) | `/health` reports the version from `package.json` | B4, B5 |
| B4 | Tick C1 and C3 in Issue #15 | Nisanur | B3 | the evidence is the production deploy and the tag | — |
| B5 | Delete merged branches; final tag (`v1.0.1` if A4 or A5 came after B3); zip on learn.bilgi | Güney | B3, A4, A5 | the zip must contain the test document | G1, C7 |
| C1 | P1 rehearsal on staging, timed, with the #78 flow (`admin1` window) | Nehir, Azra | — (#72 and #78 merged) | — | C3 |
| C2 | Ask for the presentation date; set the rehearsal day | Güney | — | — | C3 |
| C3 | Presentation parts and one full rehearsal | everyone | C1, C2 | — | P5 |
| S1 | Add the E2 note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38 | Güney | — | — | E2 tick (Nisanur) |
| S3 | `create-request.puml`: participant "R2 bucket" to "Photo bucket", with its PNG (found in #77) | Nehir | — | her diagram (CLAUDE.md section 3) | F1 |

### Abed

```
Abed, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: D3, D6, D7; keep A2, C4, C5.

Done: #75 merged and on staging, A2 on test_work, E2 notes on #34 and #66. Güney deleted
feat/triage-groq, test/d1-unit-tests and fix/triage-category-names. Thank you.
Waits:
1. After Güney says #62 is merged (step A5): merge main into #44, keep the test_work version of
   docs/testing/REPORT.md where they differ, run CI, ask Güney for the Approve again (a new
   commit dismisses it), merge #44. Tell Güney: the final tag waits for it.
2. Presentation (step C3): P4 with Zeynep (functional and non-functional test results, D1 to D8).

Your agent commits under its own name in its environment; set git user.name and user.email to
your linked account before each commit (A2), and keep the Co-Authored-By line (E4).
Agent: the staging password and room links come from environment variables only; never in the
repository, a PR, a log or a chat.
```

### Nehir

```
Nehir, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, F1, P1, P5; keep A2.

Done: #72 and #74 merged. Thank you.
1. Small PR (step S3), branch docs/photo-bucket-name: in docs/design/sequence/create-request.puml
   the participant is still "R2 bucket"; components.md calls it "Photo bucket" (Tigris since
   2026-11-23). Rename it, render the PNG next to it, and say in the PR which renderer you used.
   Reviewer: Güney.
2. Now (step C1): the P1 rehearsal on staging with Azra, from the walkthrough after #78 (Azra's
   steps 6 and 7 run in the admin window). Time it (target 5 minutes) and tick the checklist only
   for what you actually saw. If a screen differs from your local run, open a Bug issue.
Waits:
3. Presentation (step C3): P1 with Azra on the deployed app, and the full rehearsal.
```

### Güney (own tasks, for the record)

```
Chain B, code delivery (first, because of the 2026-11-28 deadline):
1. Version 1.0.0 (step B2, #79, draft): after the production services exist, add their links to
   the README, mark the PR ready, ask Nisanur or Abed for the Approve, merge.
2. By 2026-11-28 (step B3): production resources (Render qrest-api-production and
   qrest-web-production, Neon qrest-production, Tigris bucket, Groq production key in Render;
   production seed in SEED_MODE=production; GitHub secrets DATABASE_URL_PRODUCTION,
   RENDER_SERVICE_ID_PRODUCTION, RENDER_SERVICE_ID_WEB_PRODUCTION and variables API_URL_PRODUCTION,
   WEB_URL_PRODUCTION), tag v1.0.0 on the #79 merge commit with its release, check /health on
   production, tell Nisanur (C1, C3).
3. Before the zip (step B5): delete every other merged branch, decide on screenshots/staff-screens
   (C7); if #62 or #44 was merged after v1.0.0, tag v1.0.1; zip of the last tag on learn.bilgi by
   2026-11-30 (G1).
Chain A, test document:
4. After Yeşim's Approve (step A4): merge #62, the PDF with its images on learn.bilgi by
   2026-11-29, then tell Abed (#44) and Nisanur (ticks).
Chain C and side work:
5. Review Nehir's photo-bucket diagram PR (step S3).
6. Ask for the presentation date; own part P2 (workflow, docs/ai/ai-pipeline.md); set the
   rehearsal day (step C2).
7. E2 (step S1): add the note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38, then "done" in
   Issue #15.
8. Optional, Render settings of qrest-web-staging (and the same on qrest-web-production): add
   form-action 'self' to the Content-Security-Policy header; it closes the one medium alert left in
   the second ZAP run. Not a code change.
Later, not urgent: the Cloudflare Pages project and token, the Tigris key qrest-api-staging-3.
```
