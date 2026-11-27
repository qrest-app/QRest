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

## Final round (2026-11-27, updated in the evening): test document, code delivery, presentation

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

A1 (Güney, `de7e091`) and A2 (Abed, `3e1265d`) are on `test_work`; A3: Yeşim was asked for
a new review of #62 with a table of every point. B1: Abed's #75 is fixed (author and scenario
names 4.1b and 4.1c), CI green, waiting for Güney's Approve. S3: #73 merged. Abed's E2 notes
on #34 and #66 are done. Azra opened #76 (S2).

### Three chains of work

The open work forms three chains. A step starts only when the steps it waits for are done.

- **Chain A, test document (D1-D8, due 2026-11-29):** Yeşim's new review of #62, then the
  merge and the PDF (A4), then what waits for the merge (A5, A6). Why this order:
  `REPORT.md` may change in no other PR until #62 is merged, so #44 and the Issue #15 ticks
  come after it.
- **Chain B, code delivery (B4, C1, C3, C7, G1, due 2026-11-28 and 2026-11-30):** the triage
  fix (#75, B2) goes into `main` before the tag, so production does not start with the broken
  fallback; then production and `v1.0.0` (B3); then the final tag and the zip (B5). The zip
  is made from the **last** tag of `main`. If #62 or #44 is merged after `v1.0.0`, Güney tags
  `v1.0.1` after them and zips that tag, so the zip contains the test document.
- **Chain C, presentation (P1-P5):** the P1 rehearsal on staging (C1) can start now; the
  presentation parts and the full rehearsal (C3) wait for the date.

Side work with no chain: Güney's E2 notes (S1), Azra's #76 (S2), Nehir's #72 and #74 (S4).

### Order: who waits for whom

| # | Step | Who | Waits for | Why it waits | Unblocks |
|---|---|---|---|---|---|
| A4 | Merge #62; PDF with its images on learn.bilgi | Güney | Yeşim's Approve (asked 2026-11-27) | the protection rule needs her Approve | A5, A6, B5 |
| A5 | Merge `main` into #44, fix the `REPORT.md` conflict, merge #44 | Abed | A4 | `REPORT.md` is locked to #62 until then | B5 |
| A6 | Tick D1, D3, D4, D6, D7 (and E3) in Issue #15 with evidence | Nisanur | A4 | the evidence is the merged document | — |
| B2 | Re-review and approve #75; Abed merges, staging deploys by itself | Güney | — (#75 is fixed) | — | B3, C1 is safer |
| B3 | Production resources, tag `v1.0.0` with its release, `/health` on production | Güney | B2 (at the latest on 2026-11-28 evening, then without it) | production starts with the fixed fallback | B4, B5 |
| B4 | Tick C1 and C3 in Issue #15 | Nisanur | B3 | the evidence is the production deploy and the tag | — |
| B5 | Delete merged branches; final tag (`v1.0.1` if A4 or A5 came after B3); zip on learn.bilgi | Güney | B3, A4, A5 | the zip must contain the test document | G1, C7 |
| C1 | P1 rehearsal on staging, timed | Nehir, Azra | — (staging is seeded) | — | C3 |
| C2 | Ask for the presentation date; set the rehearsal day | Güney | — | — | C3 |
| C3 | Presentation parts and one full rehearsal | everyone | C1, C2 | — | P5 |
| S1 | Add the E2 note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38 | Güney | — | — | E2 tick (Nisanur) |
| S2 | Review #76 (notice language, US-I18N); Azra merges | Güney, then Azra | — | — | in `v1.0.0` only if merged before B3 |
| S4 | Fix the review points on #72 (photo input) and #74 (QR rotation answer); Güney approves, Nehir merges | Nehir, then Güney | Güney's review comments (posted 2026-11-27) | — | #74: the agreed QR answer for C3 |

### Abed

```
Abed, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, D6, D7, F3; keep A2, C4, C5.

Done: #75 fixed, A2 on test_work, E2 notes on #34 and #66. Thank you.
1. Step B2: when Güney approves #75, merge it (merge commit, then delete the branch). The staging
   deploy runs by itself; no new seed is needed.
Waits:
2. After Güney says #62 is merged (step A5): merge main into #44, keep the test_work version of
   docs/testing/REPORT.md where they differ, run CI, merge #44. Tell Güney: the final tag waits for it.
3. Presentation (step C3): P4 with Zeynep (functional and non-functional test results, D1 to D8).

Your agent commits under its own name in its environment; set git user.name and user.email to
your linked account before each commit (A2), and keep the Co-Authored-By line (E4).
The branches feat/triage-groq and test/d1-unit-tests: Güney deletes them (your environment cannot).
Agent: the staging password and room links come from environment variables only; never in the
repository, a PR, a log or a chat.
```

### Zeynep

```
Zeynep, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: B3, D4, P3, P4; keep A2.

Your parts of #62 are pushed; nothing is open for you on test_work.
Waits:
1. Presentation (step C3), when Güney gives the date:
   - P3 with Nisanur: data model, migrations, and the index decision (§9.2 and §10: the index is
     not used at this size, and why).
   - P4 with Abed: the database tests and the dashboard at scale (770 ms and 6.1 s on staging).
```

### Nisanur

```
Nisanur, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: B2, C8, E2, P3; as team contact, Issue #15.

1. E2 (step S1): keep your list in Issue #15 current. Abed's #34 and #66 are done; Güney's ten
   PRs are open. Tick E2 when the list is empty.
Waits:
2. When Güney says #62 is merged (step A6): tick D1, D3, D4, D6 and D7 in Issue #15, one comment
   with the evidence (PR and commit). E3 is ticked with them (#65, docs/ai/ai-pipeline.md).
3. When Güney says v1.0.0 deployed production (step B4): tick C1 (production deploy on a tag) and
   C3 (a tag and release for the milestone).
4. Presentation (step C3): P3 with Zeynep (modules, real-time, key decisions; material in
   docs/design/REPORT.md and components.md). Agree on the answer to the QR rotation question with
   Nehir and Azra before the rehearsal (Nehir's #74 holds the written answer).
```

### Nehir

```
Nehir, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, P1, P5, E2; keep A2.

1. Now (step S4): Güney's review points on your two PRs, as new commits on the same branches:
   - #72 (photo input): the #15 IDs and the E2 note in the description; merge before the rehearsal.
   - #74 (QR rotation answer): say that the token is the room number signed with HMAC, and add the
     known limitation that an old printed code still creates requests until the secret changes.
   Then ask Güney for the review again. After his Approve, you merge.
2. Now (step C1): the P1 rehearsal on staging with Azra. Staging is seeded with the English
   category names; the password has not changed. Time it (target 5 minutes) and tick the checklist
   in the walkthrough only for what you actually saw. If a screen differs from your local run,
   open a Bug issue.
   Note: until Abed's #75 is merged and deployed, a request made while Groq is rate-limited (more
   than 30 requests per minute) gets no suggested category. That is the known bug, not a seed
   problem; do not send many requests in a row.
3. Agree on the QR rotation answer with Nisanur and Azra (the text of #74).
Waits:
4. Presentation (step C3): P1 with Azra on the deployed app, and the full rehearsal.
```

### Azra

```
Azra, final round (2026-11-27 evening). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, P1, P5, E2; keep A2.

Done: #76 (notice language) is open with green CI; Güney reviews it (step S2). Answer his
comments with new commits on the same branch; after his Approve, you merge.
1. Now (step C1): the P1 rehearsal on staging with Nehir. Staging is seeded with the English
   category names; the password has not changed. Set the dashboard range to 01.07.2026-30.09.2026
   first. If a screen differs from your local run, open a Bug issue. (Same note on the triage
   fallback as in Nehir's block.) If #76 is merged before the rehearsal, check that a notice changes
   with the language switch.
Waits:
2. Presentation (step C3): P1 with Nehir on the deployed app, and the full rehearsal.
```

### Güney (own tasks, for the record)

```
Chain B, code delivery (first, because of the 2026-11-28 deadline):
1. Re-review #75 and approve it (step B2); Abed merges.
2. By 2026-11-28 (step B3): production resources (Render qrest-api-production and
   qrest-web-production, Neon qrest-production, Tigris bucket, Groq production key in Render;
   production seed in SEED_MODE=production), tag v1.0.0 with its release, check /health on
   production, tell Nisanur (C1, C3).
3. Before the zip (step B5): delete feat/triage-groq and test/d1-unit-tests (Abed's environment
   cannot) and every other merged branch, decide on screenshots/staff-screens (C7); if #62 or #44
   was merged after v1.0.0, tag v1.0.1; zip of the last tag on learn.bilgi by 2026-11-30 (G1).
Chain A, test document:
4. After Yeşim's Approve (step A4): merge #62, the PDF with its images on learn.bilgi by
   2026-11-29, then tell Abed (#44) and Nisanur (ticks).
Chain C and side work:
5. Review #76 (Azra) and, after Nehir's fixes, #72 and #74 (steps S2, S4).
6. Ask for the presentation date; own part P2 (workflow, docs/ai/ai-pipeline.md); set the
   rehearsal day (step C2).
7. E2 (step S1): add the note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38, then "done" in
   Issue #15.
Later, not urgent: the Cloudflare Pages project and token, the Tigris key qrest-api-staging-3.
```
