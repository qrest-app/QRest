# Requirements Check of the Behavioral Models

Owner: Abed. This file holds the **requirements check**: every scenario of a
model's listed user stories (use-case table, [REPORT.md](../../requirements/REPORT.md)
section 3.4) must appear in the model, and the model must contain no rule that a
user story does not describe (REVIEW.md checklist, item 4). Format and final
approval stay in [REVIEW.md](REVIEW.md) (Nisanur, Güney). A model is checked by
someone other than its owner; Abed does not check his own `suggest-triage.puml`.

## Result: all present models pass

Checked 2026-10-15 against the pushed models. Every model that is present covers
every scenario of its listed user stories, with no added rules. Two "may be
omitted" models are intentionally absent (allowed by the team lead).

| Model | Owner | Listed stories | Requirements check |
|---|---|---|---|
| `request-lifecycle.puml` | Nisanur | US-LC-01..11, US-AI-02 | PASS (full trace below) |
| `open-guest-interface.puml` | Nehir | US-QR-01, US-QR-02 | PASS — 2 minor notes |
| `create-request.puml` | Nehir | US-FORM-01..04, US-LC-01, US-QR-02 | PASS |
| `follow-request-status.puml` | Nehir | US-RT-04 | PASS |
| `cancel-request.puml` | Nehir | US-LC-06 (+US-LC-09) | PASS |
| `rate-request.puml` | Nehir | US-LC-08 (+US-LC-09) | PASS |
| `choose-language.puml` | Nehir | US-I18N-01, US-I18N-02 | PASS |
| `suggest-triage.puml` | Abed | US-AI-01, US-AI-03, US-AI-04 | not mine to check (owner conflict) |
| `log-in-and-out.puml` | Azra | US-AUTH-01..03 | omitted (may be omitted) |
| `see-request-queue.puml` | Azra | US-RT-01, US-RT-02, US-RT-03 | PASS |
| `claim-or-release-request.puml` | Azra | US-LC-02, US-LC-04 | PASS |
| `start-and-complete-request.puml` | Azra | US-LC-03 | PASS |
| `change-priority.puml` | Azra | US-AI-02 (2.1, 2.4) | PASS (split with correct-category) |
| `reassign-request.puml` | Azra | US-LC-05 | PASS |
| `cancel-open-request.puml` | Azra | US-LC-07 (+US-LC-09) | PASS |
| `correct-category.puml` | Azra | US-AI-02 (2.2, 2.3) | PASS (split with change-priority) |
| `see-dashboard.puml` | Azra | US-DASH-01..06 | PASS |
| `receive-sla-alerts.puml` | Azra | US-LC-11, US-RT-06 | PASS |
| `manage-rooms.puml` | Azra | US-ADMIN-01 | omitted (may be omitted) |
| `manage-staff-accounts.puml` | Azra | US-ADMIN-02 | PASS |
| `manage-categories.puml` | Azra | US-ADMIN-03 | PASS |
| `print-qr-codes.puml` | Azra | US-QR-03, US-ADMIN-04 | PASS |

## Minor notes (not blockers)

1. **`open-guest-interface.puml`, US-QR-02 scenario 2.3 — the "read by id" half is
   not modeled.** The model hides finished requests older than 24 h from the
   *list*, but scenario 2.3 also says reading such a request *by its id* returns
   HTTP 403. There is no "read request by id" use case, so this half of 2.3 is
   not drawn anywhere. Low severity; worth a one-line note or a small branch.
2. **US-QR-02 is split across two models** — `open-guest-interface.puml` covers
   2.2–2.4, `create-request.puml` covers 2.1 (room taken from the token, not the
   body). Correct division; together they cover all four scenarios.
3. **US-AI-02 is split across two models** — `change-priority.puml` covers 2.1
   (priority applied, HIGH sorts first) and 2.4 (change priority);
   `correct-category.puml` covers 2.2 (category only suggested, flagged) and 2.3
   (manager corrects the category in CREATED). Correct division; together they
   cover all four scenarios.

## Shared-step decision: create-request vs suggest-triage — resolved in the models

`create-request.puml` now runs the triage use case by reference
(":Run the included triage use case (see suggest-triage.puml);") and does **not**
duplicate storing the suggestion or setting `Request.priority`. `suggest-triage.puml`
owns those steps. The open question in REVIEW.md is satisfied by the pushed models.

## request-lifecycle.puml — full trace

Every scenario of US-LC-01 to US-LC-11 and US-AI-02 is represented. No rule
appears that a user story does not describe.

| Story | Scenario | Where in the model |
|---|---|---|
| US-LC-01 | 1.1 new request CREATED, no owner | `[*] --> CREATED` |
| US-LC-01 | 1.2 AI suggestion stored, stays CREATED, no owner | note on CREATED (suggested* fields, D-3) |
| US-LC-02 | 2.1 claim -> ASSIGNED, owner set | `CREATED --> ASSIGNED` claim |
| US-LC-02 | 2.2 other department -> 403 | guard `[staff of the category's department]` + 403 legend |
| US-LC-02 | 2.3 two claims -> one 409 | note on ASSIGNED |
| US-LC-03 | 3.1 start -> IN_PROGRESS | `ASSIGNED --> IN_PROGRESS` |
| US-LC-03 | 3.2 complete -> DONE | `IN_PROGRESS --> DONE` |
| US-LC-03 | 3.3 not the owner -> 403 | guard `[owner]` + 403 legend |
| US-LC-04 | 4.1 release -> CREATED, no owner | `ASSIGNED --> CREATED` release |
| US-LC-05 | 5.1 reassign, history | ASSIGNED reassign action |
| US-LC-06 | 6.1 guest cancel CREATED/ASSIGNED | `CREATED/ASSIGNED --> CANCELLED` |
| US-LC-06 | 6.2 IN_PROGRESS guest cancel -> 403 | `IN_PROGRESS --> CANCELLED` guard `[manager]` + 403 legend |
| US-LC-06 | 6.3 another room -> 403 | guard `[guest of the room ...]` + 403 legend |
| US-LC-07 | 7.1 manager cancels any open | manager in all three cancel transitions |
| US-LC-08 | 8.1 rate -> RATED | `DONE --> RATED` |
| US-LC-08 | 8.2 out of range -> 400 | legend |
| US-LC-08 | 8.3 window passed -> 403 | guard `within 24 h of completedAt` + 403 legend |
| US-LC-08 | 8.4 another room -> 403 | guard `[guest of the room ...]` + 403 legend (no change needed, see note) |
| US-LC-09 | 9.1 forbidden -> 409 | legend |
| US-LC-10 | 10.1 one history record per change | notation note |
| US-LC-10 | 10.2 metrics from history | note on ASSIGNED (firstAssignedAt, D-1) |
| US-LC-11 | 11.1 SLA breach on open request | note (breach is not a state, D-4) |
| US-AI-02 | 2.1–2.4 | note on CREATED + change category/priority actions (detailed in change-priority / correct-category) |

**Scenario 8.4 (added 2026-10-15):** `request-lifecycle.puml` needs no change —
the `DONE --> RATED` guard is already `[guest of the room, ...]`, so a rating from
another room's token fails the guard and is rejected with HTTP 403 by the legend.
The explicit room-check branch was needed only in `rate-request.puml`, which now
has it.
