# How QRest uses AI coding agents

This document describes the workflow the team follows when it works with AI coding agents,
and shows it with examples from the pull requests. It answers item E3 of the instructor's
review (Issue #15, "AI pipeline documented"). The rules themselves are in
[`CLAUDE.md`](../../CLAUDE.md); this document explains how they are applied and what they
produced.

The principle comes from the charter (section 4, "AI Agents in the Development Process"):
**the agent proposes and does the work it is given; a person decides, reviews and is
responsible for what is merged.**

## 1. Tools

| Tool | Used for | Who |
|---|---|---|
| Claude Code (CLI, desktop app and web) | Design drafts, code, tests, CI, deployment, documents, reviews | Every team member |
| Codex | Implementation of the guest app on the real API (#40) | Nehir, alongside Claude Code |
| [`CLAUDE.md`](../../CLAUDE.md) | The shared instruction set of every agent: team, roles, rules, design contract, the instructor's requirements | Kept by Güney |
| [`docs/ai/team-messages.md`](team-messages.md) | One self-contained task message per person; each person gives it to their own agent | Written by Güney |
| GitHub Actions (tests, coverage, SonarQube, Semgrep, gitleaks) | The automatic checks every agent-written change must pass | Everyone |

The AI feature inside the product (request triage with Groq) is a different subject; it is
described in the Design Report, section 6.1.

## 2. The pipeline

```mermaid
flowchart TD
    A["Güney: decision and task message<br/>(CLAUDE.md, team-messages.md)"] --> B["Team member gives the message<br/>and CLAUDE.md to their agent"]
    B --> C["Agent: reads the design contract,<br/>proposes options with trade-offs"]
    C --> D{"Person decides"}
    D -->|"needs a new package,<br/>a design change or another<br/>person's file"| A
    D -->|"within the rules"| E["Agent: implements in small steps,<br/>runs tests, build and type check"]
    E --> F["Person checks the result against<br/>the code, the API and the run"]
    F --> G["Pull request: what changed, tests,<br/>Issue #15 items, AI usage (E2, E4, E5)"]
    G --> H["CI: tests with the expected-failures list,<br/>coverage, SonarQube, Semgrep, gitleaks"]
    H --> I["Review by another person<br/>(comments, then Approve)"]
    I -->|"changes requested"| E
    I -->|"Approve and CI green"| J["Author merges; the branch is deleted"]
```

### 2.0 Before the code: requirements, analysis and design

The same rule applied before any code was written; each phase report records it in its own
"Use of AI" section, with the agent's errors that people caught:
- **Requirements** ([Requirements Report §7](../requirements/REPORT.md#7-use-of-ai)): each person
  decided the content of their area (the plan, the user stories, the tests) and the agent drafted
  the documents, the PERT schedule, the traceability tables and the acceptance test suite (#2),
  under rules fixed first (one file per story, a test fails on an assertion, never fakes a case).
- **Analysis** ([Analysis Report §7](../analysis/REPORT.md#7-use-of-ai)): people chose the
  entities, relations and models to keep; the agent drafted the PlantUML models and checked them
  against the requirement files. The first draft of that section described only one person's
  use of AI; the gap was noticed and the section was rewritten from every member's answer.
- **Design** ([Design Report §7](../design/REPORT.md#7-use-of-ai)): Nisanur fixed the module and
  class names in `components.md` first; the agents then drafted the sequence and class diagrams
  from them. A separate agent session, which had written none of the diagrams, compared every
  call in the sequence diagrams with the class diagram and listed 30 findings; the team lead
  checked a sample in the files before acting, and the owners fixed their own diagrams. The
  architecture and real-time choices followed the charter's "propose, compare, choose" rule, and
  the AI provider of the product was chosen there (Design Report 6.1).

### 2.1 Instructions before work

Every agent starts from the same two inputs:
- **`CLAUDE.md`** (section 1 to 8): who owns which folder, the design contract (names from
  `components.md`, ids in request bodies, error codes from `@qrest/shared`), the branch and
  review order, the package and secret rules, and the table of the instructor's
  requirements with an owner for each.
- **The person's task message** in `team-messages.md`: the task, the Issue #15 items it must
  meet, what it waits for, and "Agent:" lines that tell the agent where to stop. Examples:
  - "an issue in someone else's module is reported to its owner, not fixed in Abed's PR";
  - "if the API answers differently from components.md, do not work around it in the web
    app; tell Azra to contact Nisanur";
  - "the staging password comes from an environment variable; never put it in the
    repository, a PR, a test file, a log or a chat".

Both files are changed on the branch `ai-usage` and reach `main` only through a pull request
(#17, #21, #25, #27, #35, #38, #58), so every change to the agents' instructions is reviewed
like code.

### 2.2 Propose, compare, decide

For a design question the agent lays out alternatives with their trade-offs, and a person
chooses and records the reason. Examples:

| Decision | Options the agent measured or compared | Decided by, where recorded |
|---|---|---|
| AI triage provider | Gemini free tier (7 to 20 s per answer, 503 under load) against Groq `openai/gpt-oss-20b` (median 0.5 s); three prompts on the 108-sample eval set | Güney, 2026-11-22; CLAUDE.md "Decided: AI triage provider is Groq", Design Report 6.1, implemented by Abed in #37 |
| API host | Fly.io (no free tier for new accounts) against Render (free web service, no card) | Güney, 2026-11-23; CLAUDE.md, charter, #39 |
| Photo storage | Cloudflare R2 (needs a payment method) against Tigris (S3-compatible, no card) | Güney, 2026-11-23; CLAUDE.md, #51 (Nisanur) |
| Web app host | Cloudflare Pages (`pages.dev` did not open on a team member's network) against a Render static site | Güney, 2026-11-25; Design Report decision 11, #57 |
| Static analysis | SonarCloud (paid for private repositories) against SonarQube Community Edition in CI | Güney, 2026-11-22, after Abed's check in #32; #36 |
| Code coverage tool | Jest's V8 coverage against c8 | Abed, #31 (see section 4) |

A decision the agent cannot take alone goes back to Güney: a new package (CLAUDE.md section
6), a rename or design change (section 5), or a change in another person's files (section 3).

### 2.3 Implementation and verification

The agent writes the change in small commits and runs what the repository can run: the Jest
suite against a local PostgreSQL, the expected-failures check, the type check and the build,
and for the web app a browser run against the real API. The person then checks the result
against the source, not against the agent's summary. Examples:
- **#29 (Abed):** the agent applied the field-name fixes to the acceptance tests; Abed checked
  each against `guest-form.ts` and `components.md` before pushing.
- **#41 (Azra):** the agent compared the API answers with `staff/api.ts` and the screens and
  went through the three real-API checklists in Azra's browser; Azra ran the API and the web
  app on her own machine and reviewed every change.
- **#50 (Nisanur):** the agent drafted REPORT §9.1 and then checked every sentence against the
  test run, which removed three wrong statements before the pull request.
- **#62 (Güney):** the traceability matrix is built by a script (`ci/traceability-matrix.js`)
  from the requirement files and a Jest JSON run, so the 115 of 154 scenarios can be rebuilt
  and checked by anyone, not taken from the agent's word.

### 2.4 Pull request, CI and review

Every change reaches `main` through a pull request (CLAUDE.md section 3):
1. The pull request says what changed, which tests turned green, the Issue #15 items it meets,
   and how the agent was used (E2), with the AI mistakes a person caught (E5).
2. CI must be green: the tests against `ci/expected-failures.json`, coverage with c8,
   SonarQube, Semgrep and gitleaks. A test that starts to pass must leave the list in the
   same pull request.
3. Another person reviews it on GitHub. The reviewer comments; the author pushes fixes as new
   commits; merge only after an **Approve** with CI green. Güney's own pull requests are
   approved by the owner of the area they touch.
4. The author merges, so the work stays in the author's own history (A2).

Agents also help with reviews. For Güney's reviews, his agent reads the diff against the
source and posts the review comments on the pull request directly, on his instruction; Güney
reads what was posted afterwards and corrects it in a follow-up comment when needed. An
**Approve** and a merge are given only on his explicit word. A review comment never replaces
the author's own fix: the author pushes the fixes under their own account.

### 2.5 One task through the pipeline: the guest app on the real API (#40)

| Stage | What happened (quoted from the repository) |
|---|---|
| **Task message** (team-messages.md, Nehir, step 4) | "Switch the guest app from the mocks to the real API (B1) [...] and the live status over the guest SSE stream GET /g/:qrToken/stream" and "Agent: if the API answers differently from components.md, do not work around it in the web app; tell Nehir to contact Nisanur with the route, the request and the answer." |
| **Agent's output** (#40, commit `3f10566`) | The status screen built its timeline from the request: `{ status: RequestStatus.ASSIGNED, at: request.firstAssignedAt }` (`GuestApp.tsx:380`). The stream handler treated every error as a dropped network: `stream.onerror = () => onConnectionChange('reconnecting');` (`api.ts:189`). Type check and build passed, and the mock showed a time for every step. |
| **Human review** (Güney, 2026-11-23, on #40) | "`GuestApp.tsx:380` reads `request.firstAssignedAt`, but the guest answer does not have it. `guestRequestJson` (`request-json.ts:73`) returns only the common fields and `photoUrl`." And: "`EventSource` retries only after a network drop. When the stream answers 401 (room deactivated or invalid token, US-RT-05 5.2), `readyState` is `CLOSED` and it never retries. The guest then sees 'reconnecting' forever." |
| **Follow-up task** (team-messages.md, Nehir) | "The timeline reads firstAssignedAt, which the guest answer does not have; drop it or ask Nisanur and Güney to add it to the guest view." and "When the SSE stream is closed (401), show the invalid-room or 'connection lost' state instead of 'reconnecting' forever." |
| **Fix** (Nehir with her agent, commit `19c6c50`) | The step shows no time, in the mock too: `{ status: RequestStatus.ASSIGNED, at: null }`, with no API change. The stream reports `closed` when `stream.readyState === EventSource.CLOSED`, the page calls `resolve` again, and shows the invalid-room screen on 401 or "Live updates stopped" with a retry. |
| **Verification** | A stub API whose `/stream` answers 401 and 500, and a ten-step run against the real API, including a room deactivated while its status screen is open (REPORT §9.3). CI green, then an Approve. Nehir recorded the mistake in the PR under E5. |

The agent's code compiled and looked right against the mock; what it got wrong was the contract
with the API. The review found it by reading the API's own answer (`guestRequestJson`), which is
the check the pipeline puts at the review step.

## 3. Traceability of AI contributions (E4)

- **Commits:** many commits carry a `Co-Authored-By` line for the agent (for example in #2 and
  #40); CLAUDE.md section 7 allows these lines.
- **Pull requests:** an "AI usage" section says what the agent did and what the person
  checked, for example #29, #31, #37, #40, #41, #50, #57, #62.
- **Reports:** the Requirements, Analysis and Design Reports each have a "Use of AI" section
  (section 7) with the errors caught in that phase. The Software Testing Report
  (`docs/testing/REPORT.md`) has no such section yet: its AI use is recorded in the pull requests
  that wrote it (for example #50 for §9.1, #40 for §9.3, #62 for `docs/tests/` and §10) and in
  section 4 below. A "Use of AI" section is added to it after #62, the test delivery, is merged,
  so that pull request does not change under review.
- **Instructions:** the agents' instructions are files in the repository (`CLAUDE.md`,
  `team-messages.md`), with their history in git.

## 4. AI mistakes caught by people (E5)

The workflow is built on the assumption that the agent will be wrong sometimes. These are
mistakes that a person found before or during review, and how:

| PR | What the agent did wrong | How it was found | Result |
|---|---|---|---|
| #2 | A generated test failed with a missing-file error, although every test must fail on an assertion | The suite was run again in the review of #2 | Recorded as open item 4 of the Requirements Report |
| #31 | The first coverage setup used Jest's own V8 coverage and claimed to cover `apps/api/dist`; CI showed only 119 lines | Abed read the CI result | Switched to c8, which covers the app (91% of lines) |
| #37 | Re-rendered `deployment.png` and `architecture.png` with other fonts, and touched `deployment.puml`, which is Güney's file | Abed compared the images and checked the owner | Both files reverted |
| #41 | Rewrote the `GET /dashboard/staff` answer in a sequence diagram (Nisanur's area), and changed shared locale files before Nehir was asked | Azra, against the ownership rule | Reverted; Nisanur fixed the diagram in #54; Nehir agreed before the commit |
| #40 | The guest status screen read `firstAssignedAt`, which the guest API does not return, so the real API showed a different timeline than the mock | Güney's review compared the page with `guestRequestJson` | Removed from the page and the mock |
| #50 | The report draft had three wrong statements (a test count, a number of fixes, a wrong source for a rule) | Nisanur checked each sentence against the run | Corrected before the PR |
| #57 | Recorded a wrong Cloudflare Pages address; put a file deletion into a commit marked "on behalf of Nisanur" | Güney read the address and the commit list | Address corrected; the commit split before the PR |
| #59 / #62 | The SonarQube issue keys were flagged by gitleaks as secrets; `.gitignore` hid `docs/tests/coverage`; the ZAP table said the web app sends no HSTS; the SonarQube impact count was wrong | CI (gitleaks); Abed; Nisanur in review | All fixed before the final pull request |
| #61 | The first diagnosis of the failing photo upload (checksum headers) was only one of three causes | The error log added in #61 showed the HTTP status; Güney fixed the key and the bucket permission | Photo upload works on staging (REPORT §9.1) |

Two patterns repeat: the agent **crosses ownership lines** (it edits a file that belongs to
someone else because it is "obviously out of date"), and it **states a result it has not
checked** (a coverage claim, a count, a cause). Both are caught by the same two checks: the
ownership rule in CLAUDE.md section 3, and a person comparing the claim with the source or the
run.

## 5. What the agent may not do

These limits are in CLAUDE.md and in the task messages, and they held in this project:
- **Decide:** packages, design changes, merge order and approvals are decided by people
  (Güney for the general decisions, the owner for their module).
- **Add a package** without Güney's approval; every package is pinned to an exact version at
  least two weeks old.
- **Handle secrets:** real values live only in Render and GitHub secrets. An agent reads them
  from the environment and never writes them into a file, a pull request, a log or a chat.
  Keys are created and entered by a person.
- **Edit another person's area** without that person, or a commit marked "on behalf of".
- **Weaken a check:** a failing test is not skipped or loosened to make CI green; it either
  goes on the expected-failures list with a reason or the code is fixed.
- **Run destructive commands** such as `prisma migrate reset`; a person runs them.

## 6. Limits of this workflow

- The rules are kept by people. GitHub cannot enforce the review order on this private
  repository without GitHub Pro (CLAUDE.md section 3).
- An agent's summary of a run can be wrong; the evidence is the CI run, the artifact or the
  file, and the reports cite those.
- The quality of the result depends on the instructions: when `CLAUDE.md` was missing a rule
  (for example who owns a diagram), the agent made the wrong choice, and the rule was added.
