# Final Approval of the Behavioral Models

Owner: Nisanur. Every model is checked against this list before Güney builds the images and the report. A model is approved when every item is "yes".

From now on a review is submitted as a pull request review on GitHub, so that it stays on record with its author and date. This file keeps the checklist and the summary of the results.

## Checklist

1. **Template:** the file starts from [TEMPLATE.puml](TEMPLATE.puml), every header line is filled in and the "How to use" lines are deleted.
2. **File name and owner:** the file name and the owner match the table in [README.md](README.md).
3. **Use case name:** the title and the header use the exact name from the use case diagram.
4. **User stories:** every scenario of the listed user stories appears in the model, and the model contains no rule that a user story does not describe.
5. **Entity and field names:** exactly as in [er-diagram.puml](../data/er-diagram.puml).
6. **State changes:** each one is a transition of [request-lifecycle.puml](request-lifecycle.puml), done by an actor that the lifecycle allows.
7. **Error flows:** each error branch shows the HTTP status code from the requirement document.
8. **Level of detail:** only actor lanes and one QRest lane. No frontend, backend or database lanes.
9. **Renders:** the file builds an image without a PlantUML error.

The two data models are checked with a shorter list, because they have no template and no flows:

1. **Coverage:** every entity and field that a behavioral model uses exists in the ER diagram.
2. **Consistency:** the domain model and the ER diagram have the same entities and the same relations.
3. **Lifecycle support:** the ER diagram has every field that [request-lifecycle.puml](request-lifecycle.puml) sets.
4. **Renders:** both files build an image without a PlantUML error.

## Status

Updated on 2026-10-15 after the final check. The format review of Azra's models was done by Nisanur on [pull request #5](https://github.com/Guney-Tepeli/QRest/pull/5) (approved on 2026-10-15, after the final check). Her optional comment on `see-request-queue.puml` was applied: each path now ends in its own lane. "Format" is checked against the checklist above; "Requirements" is the check in [consistency.md](consistency.md), done by someone other than the owner.

| Model | Owner | Format | Requirements | Notes |
|---|---|---|---|---|
| `../data/domain-model.puml` | Zeynep | approved | n/a | Request note now uses the state names |
| `../data/er-diagram.puml` | Zeynep | approved | n/a | Enum values listed; `RequestStatus` has the six states, `TriageSource` matches `suggest-triage.puml` |
| `request-lifecycle.puml` | Nisanur | approved | passed | |
| `open-guest-interface.puml` | Nehir | approved | passed | Read-by-id branch of US-QR-02 2.3 added |
| `create-request.puml` | Nehir | approved | passed | Requested changes made; network error moved to the Guest lane in the final check |
| `follow-request-status.puml` | Nehir | approved | passed | Requested changes made (lanes, loop) |
| `cancel-request.puml` | Nehir | approved | passed | Requested change made (lane) |
| `rate-request.puml` | Nehir | approved | passed | Room check (US-LC-08 8.4) and status check (409) added |
| `choose-language.puml` | Nehir | approved | passed | Requested changes made |
| `suggest-triage.puml` | Abed | approved | passed | Requirements check done by Güney, not by the owner |
| `log-in-and-out.puml` | Azra | omitted | n/a | may be omitted |
| `see-request-queue.puml` | Azra | approved | passed | End node moved into each path's lane (PR #5 comment) |
| `claim-or-release-request.puml` | Azra | approved | passed | US-LC-10 added to the header in the final check |
| `start-and-complete-request.puml` | Azra | approved | passed | US-LC-10 added to the header in the final check |
| `change-priority.puml` | Azra | approved | passed | Note added: a manager takes the same steps (US-AI-02 2.4) |
| `reassign-request.puml` | Azra | approved | passed | |
| `cancel-open-request.puml` | Azra | approved | passed | US-LC-10 added to the header in the final check |
| `correct-category.puml` | Azra | approved | passed | |
| `see-dashboard.puml` | Azra | approved | passed | |
| `receive-sla-alerts.puml` | Azra | approved | passed | |
| `manage-rooms.puml` | Azra | omitted | n/a | may be omitted |
| `manage-staff-accounts.puml` | Azra | approved | passed | Role change and deactivation apply to any account (US-ADMIN-02 2.7), wording fixed in the final check |
| `manage-categories.puml` | Azra | approved | passed | |
| `print-qr-codes.puml` | Azra | approved | passed | Decision now asks for the file format, not the number of rooms (US-ADMIN-04) |

## Open questions

All open questions of this file are resolved:

* Enum values are listed in the ER diagram, and `RequestStatus` has exactly the six lifecycle states.
* `TriageSource` values in the ER diagram are `LLM`, `RULES` and `NONE`, as in `suggest-triage.puml`.
* `create-request.puml` references `suggest-triage.puml` for storing the suggestion and setting the priority; only the triage model owns these steps.
* The Request note in the domain model uses the state names.
