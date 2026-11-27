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

## Final round (2026-11-27, afternoon): test document, code delivery, presentation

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
- Until #62 is merged, push to `test_work` only to answer Yeşim's review in **your own
  section**, and change `docs/testing/REPORT.md` and `docs/tests/` in no other PR.
- The staging password changed on 2026-11-26; Güney sends it privately. A password, token
  or room link goes into no file, PR, screenshot, chat or AI tool.
- Every PR links #15 with its IDs, says how the agent was used (E2) and notes any agent
  mistake a person caught (E5).

### Three chains of work

The open work forms three chains. A step starts only when the steps it waits for are done.

- **Chain A, test document (D1-D8, due 2026-11-29):** the last fixes on `test_work` (A1, A2),
  then Yeşim's new review (A3), then the merge and the PDF (A4), then what waits for the
  merge (A5, A6). Why this order: Yeşim reviews the whole document once more, so every fix
  must be pushed before she is asked; and `REPORT.md` may change in no other PR until #62 is
  merged, so #44 and the Issue #15 ticks come after it.
- **Chain B, code delivery (B4, C1, C3, C7, G1, due 2026-11-28 and 2026-11-30):** the triage
  fix (B1, B2) goes into `main` before the tag, so production does not start with the broken
  fallback; then production and `v1.0.0` (B3); then the final tag and the zip (B5). The zip
  is made from the **last** tag of `main`. If #62 or #44 is merged after `v1.0.0`, Güney tags
  `v1.0.1` after them and zips that tag, so the zip contains the test document.
- **Chain C, presentation (P1-P5):** the P1 rehearsal on staging (C1) can start now; the
  presentation parts and the full rehearsal (C3) wait for the date.

Side work with no chain: E2 notes on old PRs (S1), Azra's notice-language PR (S2), #73 (S3).

### Order: who waits for whom

| # | Step | Who | Waits for | Why it waits | Unblocks |
|---|---|---|---|---|---|
| A1 | `REPORT.md` line 59: "3 k6 scripts" to 4 scripts; "1 ZAP baseline scan" to 2 baseline runs (before and after the header fixes) | Güney | — | — | A3 |
| A2 | `REPORT.md` §6: active scan not run, with the reason; Playwright sentences say it was not run; non-func README line 143 wording | Abed | — | — | A3 |
| A3 | Ask Yeşim for a new review of #62 | Güney | A1, A2 | she reviews the full document once | A4 |
| A4 | Merge #62; PDF with its images on learn.bilgi | Güney | Yeşim's Approve | the protection rule needs her Approve | A5, A6, B5 |
| A5 | Merge `main` into #44, fix the `REPORT.md` conflict, merge #44 | Abed | A4 | `REPORT.md` is locked to #62 until then | B5 |
| A6 | Tick D1, D3, D4, D6, D7 in Issue #15 with evidence | Nisanur | A4 | the evidence is the merged document | — |
| B1 | Triage fallback finds the English category names (`matchCategory`), PR `fix/triage-category-names` | Abed | — (urgent) | — | B2 |
| B2 | Review and approve the B1 PR; Abed merges, staging deploys by itself | Güney | B1 | — | B3, C1 is safer |
| B3 | Production resources, tag `v1.0.0` with its release, `/health` on production | Güney | B2 (at the latest on 2026-11-28 evening, then without it) | production starts with the fixed fallback | B4, B5 |
| B4 | Tick C1 and C3 in Issue #15 | Nisanur | B3 | the evidence is the production deploy and the tag | — |
| B5 | Delete merged branches; final tag (`v1.0.1` if A4 or A5 came after B3); zip on learn.bilgi | Güney | B3, A4, A5 | the zip must contain the test document | G1, C7 |
| C1 | P1 rehearsal on staging, timed | Nehir, Azra | — (staging is seeded) | — | C3 |
| C2 | Ask for the presentation date; set the rehearsal day | Güney | — | — | C3 |
| C3 | Presentation parts and one full rehearsal | everyone | C1, C2 | — | P5 |
| S1 | Add the E2 note to the PR descriptions on Nisanur's list (Issue #15, 2026-11-27) | Güney, Abed | — | — | E2 tick (Nisanur) |
| S2 | Notice-language fix (US-I18N), small PR | Azra | C1 | the rehearsal comes first; the fix does not affect the demo | in `v1.0.0` only if merged before B3 |
| S3 | Approve #73 (this file); Güney merges | Abed, then Güney | — | — | — |

### Abed

```
Abed, final round (2026-11-27 afternoon). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, D1, D6, D7, E2, F3; keep A2, C4, C5.

1. Urgent, first (step B1): the triage keyword fallback finds no category on staging.
   Why: since #64, Category.nameEN holds "Housekeeping", "Technical" and "Room service", and
   staging is seeded with them. matchCategory in apps/api/src/triage/triage.logic.ts still checks
   categories.includes('technical' | 'roomService' | 'housekeeping'). When Groq is unavailable or
   rate-limited (429, also in a k6 run), classifyByRules returns category null, so the request has
   no category. The model path is not affected. Production must not start with this (step B3).
   How: a small PR from main, branch fix/triage-category-names, your module. Compare each key with
   the active names by letters only and return the real name, as proposed in the #64 description:
     const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
     const name = categories.find((c) => letters(c) === letters(cat)); // 'Room service' <-> 'roomService'
     if (!name) continue; ... return name;
   The fixtures keep the old keys, so the acceptance tests stay green. Add a test with the English
   names (US-AI-04, the fallback path), because no test covers this case today. Reviewer: Güney.
   After the merge the staging deploy runs by itself; no new seed is needed.
2. On test_work, your sections, one commit (step A2). Why: Yeşim asked that the report says what
   was not done; Güney asks her for a new review only after this is pushed.
   - §6: one sentence that the authenticated active scan was not run, and why (today the reason is
     only in docs/tests/non-func-tests/README.md line 143).
   - Playwright: REPORT.md lines 180, 405, 618, 679, 708 and 792 say the Playwright run "covers" or
     "is planned to cover" the browser cases. It was not run, and it will not run before the
     submission. Say so, and keep the cases as known gaps (Yeşim's point on the web app's testing).
   - docs/tests/non-func-tests/README.md line 143: "every finding of the passive scan was a missing
     header" is not true for X-Powered-By (a leaked header, as you wrote in 9405bcf). Same wording.
   Then say on #62 that it is pushed.
3. E2 (step S1): add a "How the AI agent was used" note to the descriptions of #34 and #66
   (what the agent did and what you checked), then write "done" under Nisanur's list in Issue #15.
4. Approve #73 (this file) if it is right (step S3).
Waits:
5. After Güney says #62 is merged (step A5): merge main into #44, keep the test_work version of
   docs/testing/REPORT.md where they differ, run CI, merge #44. Tell Güney: the final tag waits for it.
6. Presentation (step C3): P4 with Zeynep (functional and non-functional test results, D1 to D8).

The branches feat/triage-groq and test/d1-unit-tests: Güney deletes them (your environment cannot).
Agent: the staging password and room links come from environment variables only; never in the
repository, a PR, a log or a chat.
```

### Zeynep

```
Zeynep, final round (2026-11-27 afternoon). Give this message and CLAUDE.md to your agent.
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
Nisanur, final round (2026-11-27 afternoon). Give this message and CLAUDE.md to your agent.
Requirements to meet: B2, C8, E2, P3; as team contact, Issue #15.

1. E2 (step S1): keep your list in Issue #15 current. Tick each PR when its author writes "done";
   tick E2 when the list is empty.
Waits:
2. When Güney says #62 is merged (step A6): tick D1, D3, D4, D6 and D7 in Issue #15, one comment
   with the evidence (PR and commit). E3 is ticked with them (#65, docs/ai/ai-pipeline.md).
3. When Güney says v1.0.0 deployed production (step B4): tick C1 (production deploy on a tag) and
   C3 (a tag and release for the milestone).
4. Presentation (step C3): P3 with Zeynep (modules, real-time, key decisions; material in
   docs/design/REPORT.md and components.md). Agree on the answer to the QR rotation question with
   Nehir and Azra before the rehearsal.
```

### Nehir

```
Nehir, final round (2026-11-27 afternoon). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, P1, P5; keep A2.

1. Now (step C1): the P1 rehearsal on staging with Azra. Staging is seeded with the English
   category names; the password has not changed. Time it (target 5 minutes) and tick the checklist
   in the walkthrough only for what you actually saw. If a screen differs from your local run,
   open a Bug issue.
   Note: until Abed's triage fix (step B1) is deployed, a request made while Groq is
   rate-limited (more than 30 requests per minute) gets no suggested category. That is the known
   bug, not a seed problem; do not send many requests in a row.
2. Agree on the QR rotation answer with Nisanur and Azra.
Waits:
3. Presentation (step C3): P1 with Azra on the deployed app, and the full rehearsal.
```

### Azra

```
Azra, final round (2026-11-27 afternoon). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, P1, P5, E2; keep A2.

1. Now (step C1): the P1 rehearsal on staging with Nehir. Staging is seeded with the English
   category names; the password has not changed. Set the dashboard range to 01.07.2026-30.09.2026
   first. If a screen differs from your local run, open a Bug issue. (Same note on the triage
   fallback as in Nehir's block.)
2. After the rehearsal (step S2): a small PR, branch fix/notice-language (US-I18N).
   Why: a notice keeps the text it was made with, so it does not follow a language change.
   How: store the key and its values instead of the translated text, for example
   { tone, key: 'queue.claimed', values: { room: '101' } }, and build the text with t() when it is
   shown. CategoriesPage's setNotice({ text: t(...) }) has the same pattern; change it on the queue
   and admin pages together. The PR lists the pages changed and how you checked that the notice
   changes with the language. Reviewer: Güney. If it is merged before v1.0.0 (2026-11-28), it is in
   production; if not, it goes into the final tag.
Waits:
3. Presentation (step C3): P1 with Nehir on the deployed app, and the full rehearsal.
```

### Güney (own tasks, for the record)

```
Chain A, test document:
1. On test_work (step A1): REPORT.md line 59: 4 k6 scripts (tests/load has 3; the fourth is
   docs/tests/non-func-tests/results/k6/realtime-socketio.k6.js) and 2 ZAP baseline runs (before and
   after, 1e4953d).
2. When A1 and Abed's A2 are pushed (step A3): ask Yeşim for a new review of #62.
3. After her Approve (step A4): merge #62, the PDF with its images on learn.bilgi by 2026-11-29,
   then tell Abed (#44) and Nisanur (ticks).
Chain B, code delivery:
4. Review Abed's B1 PR (matchCategory) as soon as it is open (step B2).
5. By 2026-11-28 (step B3): production resources (Render qrest-api-production and
   qrest-web-production, Neon qrest-production, Tigris bucket, Groq production key in Render;
   production seed in SEED_MODE=production), tag v1.0.0 with its release, check /health on
   production, tell Nisanur (C1, C3).
6. Before the zip (step B5): delete feat/triage-groq and test/d1-unit-tests (Abed's environment
   cannot) and every other merged branch, decide on screenshots/staff-screens (C7); if #62 or #44
   was merged after v1.0.0, tag v1.0.1; zip of the last tag on learn.bilgi by 2026-11-30 (G1).
Chain C and side work:
7. Ask for the presentation date; own part P2 (workflow, docs/ai/ai-pipeline.md); set the
   rehearsal day (step C2).
8. E2 (step S1): add the note to #17, #18, #19, #20, #21, #25, #27, #35, #36, #38, then "done" in
   Issue #15.
9. Merge #73 after Abed's Approve (step S3).
Later, not urgent: the Cloudflare Pages project and token, the Tigris key qrest-api-staging-3.
```
