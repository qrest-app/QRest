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

## Final round (2026-11-27, evening; updated 2026-11-29): test document, code delivery, presentation

This section lists only the work that is still open. Finished work is not repeated here;
it is in the pull requests and in the git history of this file.

**Deadlines.** Software Testing Report (#62) approved by Yeşim and its PDF on learn.bilgi
by **2026-11-29**. Production and the tag `v1.0.0` by **2026-11-28** (done). Code zip of the final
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

### Done since 2026-11-27 evening

- Code delivery: #79 (version 1.0.0) is merged; production runs on Render, Neon and Tigris; the
  tag and release `v1.0.0` are on the #79 merge commit, and the CI run deployed it (steps B2, B3,
  2026-11-28). `/health` on production answers version 1.0.0 with the database up; the admin
  log-in and a QR link (`https://qrest-web-production.onrender.com/g/...`) were checked.
- Nisanur ticked C1 and C3 in Issue #15 with evidence (step B4, 2026-11-28).
- Nehir's #81 (photo bucket in the create-request diagram, with its PNG) is merged (S3).
- Nehir and Azra ran the P1 rehearsal on staging, timed 4:37 (2026-11-28). A room-service
  staff account was added on staging for it: the demo seed has none, so room-service requests
  had no one to see them.
- `form-action 'self'` is in the Content-Security-Policy of both web sites (staging and
  production), the medium alert left in the second ZAP run.
- #80 (this file and `CLAUDE.md`) is merged.

### Who still gets a message here

Only Abed has a block below (#44). Nehir's and Azra's last steps (the rehearsal checklists, the
presentation part) and Nisanur's ticks are in the table and are passed on in the team chat.
Zeynep has no open step besides the presentation.

### Three chains of work

The open work forms three chains. A step starts only when the steps it waits for are done.

- **Chain A, test document (D1-D8, due 2026-11-29):** Yeşim's new review of #62, then the
  merge and the PDF (A4), then what waits for the merge (A5, A6). Why this order:
  `REPORT.md` may change in no other PR until #62 is merged, so #44 and the Issue #15 ticks
  come after it.
- **Chain B, code delivery (C3, C7, G1, due 2026-11-30):** `v1.0.0` is in production; the final
  tag and the zip (B5) are left. The zip is made from the **last** tag of `main`. If #62 or #44
  is merged after `v1.0.0`, Güney first raises the version to 1.0.1 in every `package.json`
  through a PR (`/health` reports the version from `package.json`, and C3 asks for one version
  everywhere), then tags `v1.0.1` and zips that tag, so the zip contains the test document.
- **Chain C, presentation (P1-P5):** the P1 rehearsal is done; its checklists (C1) are open; the
  presentation parts and the full rehearsal (C3) wait for the date.

Side work with no chain: Güney's E2 notes (S1).

### Order: who waits for whom

| # | Step | Who | Waits for | Why it waits | Unblocks |
|---|---|---|---|---|---|
| A4 | Merge #62; PDF with its images on learn.bilgi | Güney | Yeşim's Approve (asked 2026-11-27) | the protection rule needs her Approve | A5, A6, B5 |
| A5 | Merge `main` into #44, fix the `REPORT.md` conflict, merge #44 | Abed | A4 | `REPORT.md` is locked to #62 until then | B5 |
| A6 | Tick D1, D3, D4, D6, D7 (and E3) in Issue #15 with evidence | Nisanur | A4 | the evidence is the merged document | — |
| B5 | Version 1.0.1 PR if A4 or A5 came after `v1.0.0`, then the tag `v1.0.1`; delete merged branches and decide on `screenshots/staff-screens`; zip of the last tag on learn.bilgi | Güney | A4, A5 | the zip must contain the test document | G1, C7 |
| C1 | Rehearsal checklists in `guest-walkthrough.md`: Nehir's in #82 (reviewer Güney, `Refs #15 (P1)`), Azra's lines 177-179 | Nehir, Azra | — (rehearsal done 2026-11-28) | — | C3 |
| C2 | Ask for the presentation date; set the rehearsal day | Güney | — | — | C3 |
| C3 | Presentation parts and one full rehearsal | everyone | C1, C2 | — | P5 |
| S1 | Add the E2 note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38 | Güney | — | — | E2 tick (Nisanur) |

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

### Güney (own tasks, for the record)

```
Done 2026-11-28: #79 merged, production, tag and release v1.0.0, /health 1.0.0, admin log-in and
QR link checked, Nisanur told (C1, C3 ticked); form-action 'self' on both web sites; #81 reviewed.
Chain A, test document:
1. After Yeşim's Approve (step A4): merge #62, the PDF with its images on learn.bilgi by
   2026-11-29, then tell Abed (#44) and Nisanur (ticks); close #42, #48 and #56; fix the
   "10 issues" line in REPORT.md if it still differs from the SonarQube result.
Chain B, code delivery:
2. Before the zip (step B5): if #62 or #44 was merged after v1.0.0, a PR with version 1.0.1 in
   every package.json and a README row, then the tag v1.0.1 with its release; delete every other
   merged branch, decide on screenshots/staff-screens (C7); zip of the last tag on learn.bilgi by
   2026-11-30 (G1).
Chain C and side work:
3. Review #82 when Nehir asks (reviewer missing); Azra's checklist lines (step C1).
4. Ask for the presentation date; own part P2 (workflow, docs/ai/ai-pipeline.md); set the
   rehearsal day (step C2).
5. E2 (step S1): add the note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38, then "done" in
   Issue #15.
Later, not urgent: the test room on production (deactivate), the staging deploy hook (regenerate),
the Cloudflare Pages project and token, the Tigris key qrest-api-staging-3.
```
