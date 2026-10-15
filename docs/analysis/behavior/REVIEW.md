# Final Approval of the Behavioral Models

Owner: Nisanur. Every model is checked against this list before Güney builds the images and the report. A model is approved when every item is "yes".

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

| Model | Owner | Status | Notes |
|---|---|---|---|
| `../data/domain-model.puml` | Zeynep | pushed, not reviewed | see open questions below |
| `../data/er-diagram.puml` | Zeynep | pushed, not reviewed | see open questions below |
| `request-lifecycle.puml` | Nisanur | waiting for review by Abed | |
| `open-guest-interface.puml` | Nehir | approved | |
| `create-request.puml` | Nehir | changes requested | Repeat `\|QRest\|` after `else (yes)`: "Return HTTP 201" is drawn in the Guest lane. Move the idempotencyKey check before "Create Request" (US-FORM-04, 4.2). Remove the second photo access note; scenario 3.4 is not part of this flow. Photo access also includes managers, admins and the guest of the room (D-FORM-2). |
| `follow-request-status.puml` | Nehir | changes requested | Repeat `\|QRest\|` after `else (yes)`: "Send the new status" is drawn in the Guest lane. The stream stays open, so model the wait as a loop (`repeat ... repeat while`) instead of stopping after one event. |
| `cancel-request.puml` | Nehir | changes requested | Repeat `\|QRest\|` after the inner `else (no)`: "Reject the forbidden transition with HTTP 409" is drawn in the Guest lane. The logic is correct. |
| `rate-request.puml` | Nehir | changes requested | Add the room check: a request of another room is rejected with HTTP 403 (US-LC-08, 8.4). Add the status check: a request that is not DONE is rejected with HTTP 409 (US-LC-09), as in `cancel-request.puml`. |
| `choose-language.puml` | Nehir | changes requested | may be omitted. Remove "Open the QR link again" and "Use the saved language choice"; the first decision already covers scenario 1.4. For scenario 1.3, state that the entered text is kept. |
| `suggest-triage.puml` | Abed | format approved | Format checked: template, names, lanes, render. The requirements check is still open, and someone other than Abed should do it, because he owns this model. Uses the TriageSource values LLM, RULES and NONE (see open questions). |
| `log-in-and-out.puml` | Azra | not started | may be omitted |
| `see-request-queue.puml` | Azra | not started | |
| `claim-or-release-request.puml` | Azra | not started | |
| `start-and-complete-request.puml` | Azra | not started | |
| `change-priority.puml` | Azra | not started | |
| `reassign-request.puml` | Azra | not started | |
| `cancel-open-request.puml` | Azra | not started | |
| `correct-category.puml` | Azra | not started | |
| `see-dashboard.puml` | Azra | not started | |
| `receive-sla-alerts.puml` | Azra | not started | |
| `manage-rooms.puml` | Azra | not started | may be omitted |
| `manage-staff-accounts.puml` | Azra | not started | |
| `manage-categories.puml` | Azra | not started | |
| `print-qr-codes.puml` | Azra | not started | |

## Open questions

* The ER diagram names the enums `RequestStatus`, `RequestPriority`, `ActorType` and `TriageSource`, but not their values. `RequestStatus` must have exactly the six states of the lifecycle.
* `suggest-triage.puml` uses the `TriageSource` values `LLM`, `RULES` and `NONE`. The ER diagram should list the same values.
* `create-request.puml` and `suggest-triage.puml` both describe storing the suggestion and setting `Request.priority`. One model should own these steps; the other should only reference it.
* The note on `Request` in the domain model says "classified" and "processed". These are not states. Using the state names avoids confusion.
