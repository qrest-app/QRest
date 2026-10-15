# Requirements Check of the Behavioral Models

Owner: Abed. This file holds the **requirements check**: every scenario of a
model's listed user stories must appear in the model, and the model must contain
no rule that a user story does not describe (REVIEW.md checklist, item 4). Format
and final approval stay in [REVIEW.md](REVIEW.md) (Nisanur, Güney).

A model passes the requirements check when every listed scenario is traced to a
place in the model and nothing extra is added. A model is checked by someone
other than its owner; Abed does not check his own `suggest-triage.puml`.

## Status

| Model | Owner | Requirements check | Notes |
|---|---|---|---|
| `request-lifecycle.puml` | Nisanur | PASS | full trace below; already covers the new scenario 8.4 |
| `suggest-triage.puml` | Abed | not mine to check | owner conflict; Nehir or Güney does this one |
| `open-guest-interface.puml` | Nehir | waiting for the file | reviewed in REVIEW.md; `.puml` not on this branch yet |
| `create-request.puml` | Nehir | waiting for the file | see the shared-step decision below |
| `follow-request-status.puml` | Nehir | waiting for the file | |
| `cancel-request.puml` | Nehir | waiting for the file | |
| `rate-request.puml` | Nehir | waiting for the file | must add the 8.4 room check and the not-DONE 409 check (below) |
| `choose-language.puml` | Nehir | waiting for the file | may be omitted |
| Azra's models | Azra | not started | |

## request-lifecycle.puml — requirements check: PASS

Every scenario of US-LC-01 to US-LC-11 and US-AI-02 is represented. No rule
appears that a user story does not describe.

| Story | Scenario | Where in the model |
|---|---|---|
| US-LC-01 | 1.1 new request CREATED, no owner | `[*] --> CREATED` |
| US-LC-01 | 1.2 AI suggestion stored, stays CREATED, no owner | note on CREATED (suggested* fields, D-3) |
| US-LC-02 | 2.1 claim -> ASSIGNED, owner set | `CREATED --> ASSIGNED` claim, set assignedStaffId |
| US-LC-02 | 2.2 other department -> 403 | guard `[staff of the category's department]` + 403 legend |
| US-LC-02 | 2.3 two claims -> one 409 | note on ASSIGNED |
| US-LC-03 | 3.1 start -> IN_PROGRESS | `ASSIGNED --> IN_PROGRESS` |
| US-LC-03 | 3.2 complete -> DONE | `IN_PROGRESS --> DONE` |
| US-LC-03 | 3.3 not the owner -> 403 | guard `[owner]` + 403 legend |
| US-LC-04 | 4.1 release -> CREATED, no owner | `ASSIGNED --> CREATED` release |
| US-LC-05 | 5.1 reassign, history | ASSIGNED `reassign [manager, same department] / set assignedStaffId, history` |
| US-LC-06 | 6.1 guest cancel CREATED/ASSIGNED | `CREATED/ASSIGNED --> CANCELLED [guest of the room or manager]` |
| US-LC-06 | 6.2 IN_PROGRESS guest cancel -> 403 | `IN_PROGRESS --> CANCELLED` guard `[manager]` only + 403 legend |
| US-LC-06 | 6.3 another room -> 403 | guard `[guest of the room ...]` + 403 legend |
| US-LC-07 | 7.1 manager cancels any open | manager in all three cancel transitions |
| US-LC-08 | 8.1 rate -> RATED | `DONE --> RATED` |
| US-LC-08 | 8.2 out of range -> 400 | legend (score outside 1..5 -> 400) |
| US-LC-08 | 8.3 window passed -> 403 | guard `within 24 h of completedAt` + 403 legend |
| US-LC-08 | 8.4 another room -> 403 | guard `[guest of the room ...]` + 403 legend — see note |
| US-LC-09 | 9.1 forbidden -> 409 | legend (every undrawn transition -> 409) |
| US-LC-10 | 10.1 one history record per change | notation note (every transition writes RequestHistory) |
| US-LC-10 | 10.2 metrics from history | note on ASSIGNED (firstAssignedAt, D-1) |
| US-LC-11 | 11.1 SLA breach on open request | note (breach is not a state, D-4) |
| US-AI-02 | 2.1 priority applied | note on CREATED (suggestion); applied in suggest-triage |
| US-AI-02 | 2.2 category only suggested | note on CREATED (suggested* fields) |
| US-AI-02 | 2.3 manager corrects category in CREATED | CREATED `change category [manager] / history` |
| US-AI-02 | 2.4 change priority | `change priority [staff of department or manager]` on CREATED/ASSIGNED/IN_PROGRESS |

**Finding on scenario 8.4 (just added):** `request-lifecycle.puml` needs **no
change**. The guard on `DONE --> RATED` is already `[guest of the room, ...]`, so a
rating from another room's token fails the guard and is rejected with HTTP 403 by
the legend. The explicit room-check branch is needed only in Nehir's
`rate-request.puml` activity model (see below), not in the state diagram.

## Carried-over requirements findings (to verify when the files land)

These models are reviewed in REVIEW.md but their `.puml` files are not yet on
this branch. Recording the requirements-nature findings here so they are tracked
under the requirements check:

* **rate-request.puml (Nehir):** add the room check — a request of another room
  is rejected with HTTP 403 (US-LC-08, 8.4). Add the status check — a request
  that is not DONE is rejected with HTTP 409 (US-LC-09).

I will do the full scenario trace for each of Nehir's and Azra's models here as
soon as the files are pushed.

## Shared-step decision: create-request vs suggest-triage

`create-request.puml` (Nehir) and `suggest-triage.puml` (Abed) both drew storing
the suggestion and setting `Request.priority`. Decision (Güney): these steps live
**only in `suggest-triage.puml`**; `create-request.puml` just references the
triage use case ("include"). `suggest-triage.puml` already owns these steps, so no
change is needed there; the edit is on the create-request side. Tracked in
REVIEW.md open questions.
