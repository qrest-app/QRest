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

## Final round (2026-11-27): test document, code delivery, presentation

**Deadlines.** Software Testing Report (#62) approved by Yeşim and its PDF on learn.bilgi
by **2026-11-29**. Code zip of the final tag on learn.bilgi by **2026-11-30**. Presentation:
date not announced yet (01-02.12 or 08-09.12).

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

### Order: who waits for whom

| # | Step | Who | Waits for | Unblocks |
|---|---|---|---|---|
| 1 | Merge #69 (SonarQube 1-3, approved) | Nehir | — | the #69 link in #62 is true |
| 2 | Merge #67 (P1 walkthrough, approved) | Azra | — | step 11 |
| 3 | Re-review #66 (renamed tests), then Abed merges | Güney, then Abed | #66 CI green | step 6 |
| 4 | #62, own sections: §10 row (Zeynep), §9.3 line 578 (Nehir), §4 and §7 wording (Abed) | Zeynep, Nehir, Abed | — | step 7 |
| 5 | ZAP baseline again (required), active scan of the API (half a day at most) | Abed | tells Güney before the active scan | step 7 |
| 6 | Merge `main` into `test_work`, rebuild the traceability matrix | Güney | step 3 | step 7 |
| 7 | Ask Yeşim for a new review of #62 | Güney | steps 1, 4, 5, 6 | step 8 |
| 8 | Merge #62; PDF with its images on learn.bilgi | Güney | Yeşim's Approve | steps 9, 10 |
| 9 | Merge `main` into #44, fix the REPORT.md conflict, merge | Abed | step 8 | — |
| 10 | Tick D1, D3, D4, D6, D7 and E3 in Issue #15 with evidence | Nisanur | step 8 | — |
| 11 | Seed staging again (English category names, #64) | Güney | — | step 12 |
| 12 | P1 rehearsal on staging | Nehir, Azra | steps 2, 11 and the new password | step 15 |
| 13 | Production resources and tag `v1.0.0` | Güney | — (by 2026-11-28) | step 14, C1 tick (Nisanur) |
| 14 | Delete merged branches; zip of `v1.0.0` on learn.bilgi | Güney | step 13 | — |
| 15 | Presentation parts and one full rehearsal | everyone | the date | — |
| 16 | Triage keyword fallback finds the English category names (`matchCategory`) | Abed | — (urgent: staging is already seeded) | correct fallback on staging and in the demo |

Status, 2026-11-27 afternoon: done are steps 1 (#69), 2 (#67, #71), 3 (#66) and 11 (staging
seeded with the English names); #58 and #70 are merged. Step 16 is new: since the re-seed,
when Groq is unavailable or rate-limited (429), the keyword fallback on staging gives a
priority but no category (#64, "one point for Abed"). The model path is not affected.

### Abed

```
Abed, final round (2026-11-27). Give this message and CLAUDE.md to your agent.
Requirements to meet: D1, D3, D6, D7, E2, E5; keep C4, C5, A2.

Done, thank you: §9.5, §4, §5, §7, §8 and the §9 header on test_work (7d1b4a0, 3a264ce, 6b11398); the ZAP run step with zap-plan.yaml; #66 merged (D1 unit tests with the real scenario numbers).

Now:
1. Urgent, first (step 16; requirements B1, D1, F3): the triage keyword fallback no longer finds a category on staging.
   Since #64, Category.nameEN holds "Housekeeping", "Technical" and "Room service", and Güney has seeded staging with them.
   matchCategory in apps/api/src/triage/triage.logic.ts still checks categories.includes('technical' | 'roomService' | 'housekeeping'),
   so when Groq is unavailable or rate-limited (429, also in a k6 run) classifyByRules returns category null.
   Fix in a small PR from main (fix/triage-category-names), your module: compare each key with the active names by letters only
   and return the real name, as proposed in the #64 description:
     const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
     const name = categories.find((c) => letters(c) === letters(cat)); // 'Room service' <-> 'roomService'
     if (!name) continue; ... return name;
   The fixtures keep the old keys, so the acceptance tests stay green; add a test with the English names (US-AI-04, fallback),
   so the case is covered. Reviewer: Güney. After the merge the staging deploy runs; no new seed is needed.
2. On test_work, your sections, one commit:
   - §4: the matrix has the unit/integration column since 9952b38 (Güney). Change "will mark ... once that column is added" to "marks"; after #66 is merged Güney rebuilds it, and the tests/unit files show as unit.
   - §7: the eight-answer sweep is in tests/nonfunctional/database.test.js ("no answer contains a password, a hash, the idempotency key or a server secret", Zeynep, #22), not in security.test.js. Name the right file.
3. ZAP (D6), decided by Güney:
   a. Required: run the same plan again now that the headers are fixed: zap.sh -cmd -autorun docs/tests/non-func-tests/results/zap/zap-plan.yaml. Commit the new reports next to the old ones under a new name (for example zap-baseline-staging-after.*), and add one line per alert to the ZAP section: before, after.
   b. At most half a day: an active scan of the API on staging, logged in as a staff account (token from an environment variable, never in a file). Tell Güney before you start: it sends many requests to staging and he seeds again after it. If it does not finish, the report says it was not done and why.
   Then tell Güney on #62 that your part is pushed.
4. After #62 is merged (Güney says so): merge main into #44, keep the test_work version of docs/testing/REPORT.md where they differ, run CI, merge #44.
5. Delete the merged branch feat/triage-groq (C7).
6. Presentation: P4 with Zeynep (functional and non-functional test results, D1 to D8).

Only if time is left after 1 to 5: Playwright on staging in its own PR; axe-core needs Güney's approval first.
   Agent: the staging password and room links come from environment variables only; never in the repository, a PR, a log or a chat.
```

### Zeynep

```
Zeynep, final round (2026-11-27). Give this message and CLAUDE.md to your agent.
Requirements to meet: B3, D3, D4, D7, E2; keep A2.

Done, thank you: #64 (English category names) is merged; your note on the §9.2/§10 index point is on #62.

Now:
1. On test_work, as one commit that changes only that cell: your text for the last column of the §10 "dashboard-scale" row (your #62 comment of 2026-11-26 20:02). Güney accepted it. It answers two of Yeşim's points: the index contradiction and the 6-second result.
   Then say on #62 that it is pushed.
2. Presentation: P3 with Nisanur (data model, migrations, the index decision) and P4 with Abed (the database tests and the dashboard at scale).
```

### Nisanur

```
Nisanur, final round (2026-11-27). Give this message and CLAUDE.md to your agent.
Requirements to meet: B2, C8, E2; as team contact, Issue #15.

Done, thank you: #63 (API security headers) is merged and live; #65 (AI pipeline, E3) approved and merged.

Now:
1. Review #70 (README: branch protection on main). Approve it if it is right; Güney merges.
2. As team contact, E2: list the PRs since step 4 that have no "How the AI agent was used" note, in one comment on Issue #15, so their authors add it.
Waits:
3. When Güney says #62 is merged: tick D1, D3, D4, D6, D7 and E3 in Issue #15, one comment with the evidence (PR and commit).
4. When Güney says the v1.0.0 tag deployed production: tick C1.
5. Presentation: P3 with Zeynep (modules, real-time, key decisions; P3 material in docs/design/REPORT.md and components.md). For the P1 question on QR rotation (#67), agree on the answer with Nehir and Azra.
```

### Nehir

```
Nehir, final round (2026-11-27). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, D5, D7, P1, E2; keep A2.

Done, thank you: #40 merged and deployed; #69 and your part of #67 approved.

Now:
1. Done: #69 merged.
2. On test_work, your section, one commit: §9.3 line 578 still says #40 is "open at the time of writing". Change it to: merged on 2026-11-26 and deployed to staging. Then say on #62 that it is pushed.
3. Done: #71 (one joint timed table, the outdated question removed).
4. P1 rehearsal on staging with Azra: staging is seeded again (English category names), the password has not changed. Time it (target 5 minutes) and tick the checklist in the walkthrough only for what you actually saw.
```

### Azra

```
Azra, final round (2026-11-27). Give this message and CLAUDE.md to your agent.
Requirements to meet: B1, P1, E2; keep A2.

Done, thank you: #67 and #71 merged.

Now:
1. P1 rehearsal on staging with Nehir: staging is seeded again (English category names), the password has not changed. Set the dashboard range to 01.07.2026-30.09.2026 first. If a screen differs from your local run, open a Bug issue.
2. After the rehearsal, a small PR (fix/notice-language; US-I18N, requirements B1, E2): a notice keeps the text it was made with, so it does not follow a language change. Store the key and its values instead of the translated text, for example { tone, key: 'queue.claimed', values: { room: '101' } }, and build the text with t() when it is shown. CategoriesPage's setNotice({ text: t(...) }) has the same pattern; change it on the queue and admin pages together. The PR lists the pages changed and how you checked that the notice changes with the language. It does not affect the demo.
```

### Güney (own tasks, for the record)

```
1. Done 2026-11-27: #66 reviewed and merged (Abed); #58 and #70 merged; staging seeded again for #64.
2. Review Abed's step-16 PR (matchCategory) as soon as it is open.
3. Now that #66 is merged: merge main into test_work, rebuild the matrix (node ci/traceability-matrix.js jest-results.json > docs/tests/coverage/traceability-matrix.md).
4. When Zeynep, Nehir and Abed have pushed: ask Yeşim for a new review of #62. After her Approve: merge #62, the PDF with its images on learn.bilgi by 2026-11-29, then tell Abed (#44) and Nisanur (ticks).
5. By 2026-11-28: production resources (Render qrest-api-production and qrest-web-production, Neon qrest-production, Tigris bucket, Groq production key in Render; production seed in SEED_MODE=production), tag v1.0.0 with its release, check /health on production, tell Nisanur (C1).
6. Before the zip: delete the merged branches, decide on screenshots/staff-screens (C7); zip of v1.0.0 on learn.bilgi by 2026-11-30 (G1).
7. Presentation: ask for the date; own part P2 (workflow, docs/ai/ai-pipeline.md); set the rehearsal day (P5).
Later, not urgent: the Cloudflare Pages project and token, the Tigris key qrest-api-staging-3.
```
