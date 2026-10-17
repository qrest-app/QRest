# Requirement Analysis Report

| | |
|---|---|
| Course | CMPE 331 Software Engineering Concepts, Fall 2026-2027 |
| Project | QRest |
| Team | Güney Tepeli, Nisanur Kaptan, Nehir Artut, Azra Bilgili, Zeynep Nil Aksoylu, Abed Bikbachi |
| Repository | https://github.com/Guney-Tepeli/QRest |
| Branch | `analysis_work` |
| Date | 15.10.2026 |

This report gathers the artifacts of the Requirements Analysis phase: the data models and the behavioral models. Both are built on the approved requirement definitions in the [Requirement Specification Report](../requirements/REPORT.md) and must stay consistent with them.

## 1. Introduction

### What this deliverable contains

| Artifact | Location | Prepared by |
|---|---|---|
| Domain model and entity-relationship diagram | [`docs/analysis/data/`](data/README.md) | Zeynep Nil Aksoylu |
| Behavioral model template and review checklist | [`TEMPLATE.puml`](behavior/TEMPLATE.puml), [`REVIEW.md`](behavior/REVIEW.md) | Nisanur Kaptan |
| Request lifecycle state diagram | [`request-lifecycle.puml`](behavior/request-lifecycle.puml) | Nisanur Kaptan |
| Guest interface models (6) | [`docs/analysis/behavior/`](behavior/README.md) | Nehir Artut |
| Staff, management and administration models (12) | [`docs/analysis/behavior/`](behavior/README.md) | Azra Bilgili |
| Triage model and requirements check | [`suggest-triage.puml`](behavior/suggest-triage.puml), [`consistency.md`](behavior/consistency.md) | Abed Bikbachi |
| Folder structure, final check, images, this report | `docs/analysis/REPORT.md` | Güney Tepeli |

### Summary in numbers

| | |
|---|---|
| Data models | 2 (domain model, ER diagram) |
| Entities in the ER diagram | 8, plus 5 enumerations |
| Behavioral models | 20 (19 activity diagrams, 1 state diagram) |
| Use cases with a model | 19 of 21 (2 omitted, section 3.4) |
| User stories referenced by the models | 39 of 62 |

## 2. Data models

The diagrams are written in PlantUML. Sources and images are in [`docs/analysis/data/`](data/README.md).

### 2.1 Domain model

The domain model shows the concepts of the hotel request domain and how they relate, without columns or keys.

![Domain model](data/domain-model.png)

* **Guest is a concept but not a table.** A guest has no account (charter, Out-of-Scope). The guest is identified by the room's QR token, so a request belongs to a room, not to a person.
* **Department** groups staff accounts and categories. The category of a request decides which department's queue receives it.

### 2.2 Entity-relationship diagram

The ER diagram shows how the concepts are stored: tables, columns, primary and foreign keys, cardinalities and the values of the enumerations.

![Entity-relationship diagram](data/er-diagram.png)

Each column that is not obvious exists because a requirement needs it:

| Column or table | Requirement |
|---|---|
| `Request.slaTargetMinutes` | A request keeps the target time it was created with (D-ADMIN-3) |
| `Request.idempotencyKey` | Tapping submit twice creates one request (US-FORM-04, 4.2) |
| `Request.imageObjectKey` | One private photo per request (D-FORM-2, D-FORM-3) |
| `Request.suggestedCategoryId`, `suggestedStaffId`, `suggestedPriority`, `triageSource` | The AI suggests and never assigns; the source of the suggestion is recorded (D-3, US-AI-01, US-AI-04) |
| `Request.firstAssignedAt`, `startedAt`, `completedAt`, `cancelledAt` | First response and resolution times (US-LC-10, 10.2), rating window (D-6) |
| `Request.slaAlertedAt` | One SLA alert per request (US-RT-06, 6.2) |
| `RequestHistory` with old and new status, category, assignee and priority | Every change is recorded with who did it and when (US-LC-10, US-LC-05, US-AI-02 2.3) |
| `Rating.requestId` unique | A request is rated at most once (US-LC-08) |
| `isActive` on `Room`, `User`, `Category` | Deactivate, never erase (D-ADMIN-1) |
| `RefreshToken` with `revokedAt` | Logging out invalidates the refresh token on the server (D-AUTH-2) |
| No QR token table | The token is an HMAC of the room identifier and is verified, not stored (backend-qr-access.md, section 1) |

## 3. Behavioral models

### 3.1 Format

* **Activity diagrams with swimlanes** for the use cases. Each actor of the use case diagram has a lane, and the system is one lane named QRest. The syllabus allows business process diagrams or data flow models. An activity diagram with swimlanes is the UML form of a business process diagram, and it can show what a data flow model cannot: the decisions and the outcome of each branch, including the HTTP status code that the requirements specify.
* **One state diagram** for the request lifecycle, because it is shared by every use case that changes a request.
* **Common rules** in [`TEMPLATE.puml`](behavior/TEMPLATE.puml): entity names exactly as in the ER diagram, state changes only along the lifecycle, every branch linked to its user story scenario, and no rule that a user story does not describe.

### 3.2 Request lifecycle

![Request lifecycle](behavior/request-lifecycle.png)

### 3.3 Use case models

Use cases in the order of the use case diagram (Requirement Specification Report, section 3.4).

| Group | Use case | Model | Owner | User stories |
|---|---|---|---|---|
| Guest interface | Open the guest interface with the room QR code | [open-guest-interface.puml](behavior/open-guest-interface.puml) | Nehir | US-QR-01, US-QR-02 |
| Guest interface | Create a request | [create-request.puml](behavior/create-request.puml) | Nehir | US-FORM-01, US-FORM-02, US-FORM-03, US-FORM-04, US-LC-01, US-QR-02 |
| Guest interface | Follow the request status live | [follow-request-status.puml](behavior/follow-request-status.puml) | Nehir | US-RT-04 |
| Guest interface | Cancel a request | [cancel-request.puml](behavior/cancel-request.puml) | Nehir | US-LC-06, US-LC-09 |
| Guest interface | Rate a completed request | [rate-request.puml](behavior/rate-request.puml) | Nehir | US-LC-08 |
| Guest interface | Choose the language | [choose-language.puml](behavior/choose-language.puml) | Nehir | US-I18N-01, US-I18N-02 |
| Request triage | Suggest category, priority and assignee | [suggest-triage.puml](behavior/suggest-triage.puml) | Abed | US-AI-01, US-AI-03, US-AI-04 (US-AI-05, 5.1 noted at the model call) |
| Staff interface | Log in and log out | omitted (section 3.4) | Azra | US-AUTH-01, US-AUTH-02, US-AUTH-03 |
| Staff interface | See the live request queue | [see-request-queue.puml](behavior/see-request-queue.puml) | Azra | US-RT-01, US-RT-02, US-RT-03 |
| Staff interface | Claim or release a request | [claim-or-release-request.puml](behavior/claim-or-release-request.puml) | Azra | US-LC-02, US-LC-04, US-LC-10 |
| Staff interface | Start and complete a request | [start-and-complete-request.puml](behavior/start-and-complete-request.puml) | Azra | US-LC-03, US-LC-10 |
| Staff interface | Change the priority | [change-priority.puml](behavior/change-priority.puml) | Azra | US-AI-02 |
| Management | Reassign a request | [reassign-request.puml](behavior/reassign-request.puml) | Azra | US-LC-05 |
| Management | Cancel any open request | [cancel-open-request.puml](behavior/cancel-open-request.puml) | Azra | US-LC-07, US-LC-09, US-LC-10 |
| Management | Correct the category | [correct-category.puml](behavior/correct-category.puml) | Azra | US-AI-02 |
| Management | See the dashboard | [see-dashboard.puml](behavior/see-dashboard.puml) | Azra | US-DASH-01, US-DASH-02, US-DASH-03, US-DASH-04, US-DASH-05, US-DASH-06 |
| Management | Receive SLA alerts | [receive-sla-alerts.puml](behavior/receive-sla-alerts.puml) | Azra | US-LC-11, US-RT-06 |
| Administration | Manage rooms | omitted (section 3.4) | Azra | US-ADMIN-01 |
| Administration | Manage staff accounts | [manage-staff-accounts.puml](behavior/manage-staff-accounts.puml) | Azra | US-ADMIN-02 |
| Administration | Manage categories | [manage-categories.puml](behavior/manage-categories.puml) | Azra | US-ADMIN-03 |
| Administration | Print room QR codes | [print-qr-codes.puml](behavior/print-qr-codes.puml) | Azra | US-QR-03, US-ADMIN-04 |

#### Guest interface

**Open the guest interface with the room QR code** (Nehir; US-QR-01, US-QR-02)

![Open the guest interface with the room QR code](behavior/open-guest-interface.png)

**Create a request** (Nehir; US-FORM-01, US-FORM-02, US-FORM-03, US-FORM-04, US-LC-01, US-QR-02)

![Create a request](behavior/create-request.png)

**Follow the request status live** (Nehir; US-RT-04)

![Follow the request status live](behavior/follow-request-status.png)

**Cancel a request** (Nehir; US-LC-06, US-LC-09)

![Cancel a request](behavior/cancel-request.png)

**Rate a completed request** (Nehir; US-LC-08)

![Rate a completed request](behavior/rate-request.png)

**Choose the language** (Nehir; US-I18N-01, US-I18N-02)

![Choose the language](behavior/choose-language.png)


#### Request triage

**Suggest category, priority and assignee** (Abed; US-AI-01, US-AI-03, US-AI-04 (US-AI-05, 5.1 noted at the model call))

![Suggest category, priority and assignee](behavior/suggest-triage.png)


#### Staff interface

**See the live request queue** (Azra; US-RT-01, US-RT-02, US-RT-03)

![See the live request queue](behavior/see-request-queue.png)

**Claim or release a request** (Azra; US-LC-02, US-LC-04, US-LC-10)

![Claim or release a request](behavior/claim-or-release-request.png)

**Start and complete a request** (Azra; US-LC-03, US-LC-10)

![Start and complete a request](behavior/start-and-complete-request.png)

**Change the priority** (Azra; US-AI-02)

![Change the priority](behavior/change-priority.png)


#### Management

**Reassign a request** (Azra; US-LC-05)

![Reassign a request](behavior/reassign-request.png)

**Cancel any open request** (Azra; US-LC-07, US-LC-09, US-LC-10)

![Cancel any open request](behavior/cancel-open-request.png)

**Correct the category** (Azra; US-AI-02)

![Correct the category](behavior/correct-category.png)

**See the dashboard** (Azra; US-DASH-01, US-DASH-02, US-DASH-03, US-DASH-04, US-DASH-05, US-DASH-06)

![See the dashboard](behavior/see-dashboard.png)

**Receive SLA alerts** (Azra; US-LC-11, US-RT-06)

![Receive SLA alerts](behavior/receive-sla-alerts.png)


#### Administration

**Manage staff accounts** (Azra; US-ADMIN-02)

![Manage staff accounts](behavior/manage-staff-accounts.png)

**Manage categories** (Azra; US-ADMIN-03)

![Manage categories](behavior/manage-categories.png)

**Print room QR codes** (Azra; US-QR-03, US-ADMIN-04)

![Print room QR codes](behavior/print-qr-codes.png)

### 3.4 Omitted use cases

The assignment allows very obvious use cases to be left out. Two were left out:

| Use case | Why |
|---|---|
| Log in and log out | A standard credential check; its rules are fully stated in backend-auth.md (US-AUTH-01 to 03) and add no flow to model. |
| Manage rooms | The same add / deactivate pattern as `manage-categories.puml`, with fewer fields. |

## 4. Consistency between requirements and models

### 4.1 How consistency was checked

Every model went through three checks, each by someone other than its owner:

| Check | What it covers | Done by | Record |
|---|---|---|---|
| Format review | Template, names, lanes, state changes, HTTP codes, rendering | Nisanur Kaptan | [REVIEW.md](behavior/REVIEW.md); for the staff, management and administration models the review on [pull request #5](https://github.com/Guney-Tepeli/QRest/pull/5) |
| Requirements check | Every scenario of the listed user stories appears in the model, and the model adds no rule | Abed Bikbachi; the triage model by Güney Tepeli | [consistency.md](behavior/consistency.md) |
| Final check | All diagrams render; second pass over names, lanes and headers | Güney Tepeli | [REVIEW.md](behavior/REVIEW.md), status table |

### 4.2 What the checks changed

Consistency works in both directions: a model can be wrong, and a requirement can be incomplete.

**Requirements changed by the analysis:**

* Drawing `rate-request.puml` showed that the requirements did not say what happens when a guest rates a request of another room. Scenario 8.4 was added to US-LC-08 (HTTP 403), with its test in `tests/functional/US-LC-08.test.js`.
* Open item 6 of the Requirement Specification Report (history record of a category change) is resolved: `RequestHistory` stores the old and new category, assignee and priority.

**Models changed by the checks:**

* Format review: system steps drawn in an actor lane (a PlantUML rule: a branch continues in the lane where the previous branch ended), a live stream drawn as one event instead of a loop, missing room and status checks in `rate-request.puml`. A lane rule was added to the template.
* Requirements check: the read-by-id half of US-QR-02 scenario 2.3 was missing in `open-guest-interface.puml`.
* Data model review: enumeration values added, state names used in the domain model.
* Pull request review: the end node of `see-request-queue.puml` moved into each path's lane.
* Final check: US-LC-10 added to three headers, the manager path noted in `change-priority.puml`, the file-format decision fixed in `print-qr-codes.puml`, the account wording fixed in `manage-staff-accounts.puml`, and the network error moved to the Guest lane in `create-request.puml`.

### 4.3 Coverage

* 19 of the 21 use cases have a model; the other 2 are omitted on purpose (section 3.4).
* 39 of the 62 user stories are referenced by at least one model. The others are mostly rules and quality requirements that apply across use cases (access control, accessibility, the pipeline), as listed in section 3.4 of the Requirement Specification Report.
* Every entity and field used in a model exists in the ER diagram, and every state change is a transition of the lifecycle.

## 5. Frontend mockups

The assignment asks the team to start the mockup design in this phase. The first version of the screens is below; the design continues throughout the project. All mockup images are in the [`docs/analysis/mockups/`](mockups) folder. Owners follow the charter roles: Nehir Artut for the guest interface, Azra Bilgili for the staff, manager and admin screens.

| Screen | Use cases | User stories | Owner |
|---|---|---|---|
| [01 QR landing](mockups/01-qr-landing.png) | Open the guest interface, Choose the language | US-QR-01, US-QR-02, US-I18N-01 | Nehir |
| [02 Request form](mockups/02-request-form.png) | Create a request | US-FORM-01 to 03 | Nehir |
| [03 Live status](mockups/03-live-status.png) | Follow the request status live, Cancel a request (blocked after work starts) | US-RT-04, US-LC-06 (6.2) | Nehir |
| [04 Rating](mockups/04-rating.png) | Rate a completed request | US-LC-08 | Nehir |
| [05 Staff queue](mockups/05-staff-queue.png) | See the live request queue, Claim or release, Start and complete, Change the priority | US-RT-01 to 03, US-LC-02 to 04, US-AI-01 to 03, US-LC-11, US-A11Y-03, US-A11Y-04 | Azra |
| [06 Manager dashboard](mockups/06-manager-dashboard.png) | See the dashboard, Receive SLA alerts, Correct the category, Reassign, Cancel any open request | US-DASH-01 to 06, US-RT-06, US-AI-02, US-LC-05, US-LC-07 | Azra |
| [07 Rooms](mockups/07-admin-rooms.png) | Manage rooms | US-ADMIN-01 | Azra |
| [08 Categories](mockups/08-admin-categories.png) | Manage categories | US-ADMIN-03, US-ADMIN-05 | Azra |
| [09 QR codes](mockups/09-admin-qr-codes.png) | Print room QR codes | US-QR-03, US-ADMIN-04 | Azra |
| [10 Staff login](mockups/10-staff-login.png) | Log in and log out | US-AUTH-01, US-AUTH-02 | Azra |
| [11 Staff accounts](mockups/11-admin-staff-accounts.png) | Manage staff accounts | US-ADMIN-02, US-ADMIN-05, US-AUTH-05 | Azra |

"Manage rooms" has a screen although its behavioral model was omitted (section 3.4): the flow is simple enough to leave out of the models, but the admin still needs the screen.

All four guest screens and the category screen use the same category list (Housekeeping, Technical, Room service, Reception), because the guest form shows the categories the admin has defined.

One screen is not drawn yet: the cancel button on a request that has not started (US-LC-06, 6.1). It is tracked in [issue #6](https://github.com/Guney-Tepeli/QRest/issues/6) together with the rest of the mockup work, which continues through the project.

### Guest interface

![QR landing](mockups/01-qr-landing.png)

![Request form](mockups/02-request-form.png)

![Live status](mockups/03-live-status.png)

![Rating](mockups/04-rating.png)

### Staff, manager and admin screens

![Staff queue](mockups/05-staff-queue.png)

![Manager dashboard](mockups/06-manager-dashboard.png)

![Rooms](mockups/07-admin-rooms.png)

![Categories](mockups/08-admin-categories.png)

![QR codes](mockups/09-admin-qr-codes.png)

![Staff login](mockups/10-staff-login.png)

![Staff accounts](mockups/11-admin-staff-accounts.png)

## 6. Open items

| # | Item | Plan |
|---|---|---|
| 1 | Two use cases have no model (section 3.4). | Add them if the reviewer asks; both are simple. |
| 2 | `Request` stores timestamps (`firstAssignedAt`, `completedAt`, ...) that `RequestHistory` also records. US-LC-10 says time metrics come from the history. | The Software Design phase decides which one is the source for metrics, and how the two stay in step. |
| 3 | `change-priority.puml` shows the manager path as a note, not as a separate lane. | Accepted for this phase; the flow is the same for both actors. |
| 4 | Open item 5 of the Requirement Specification Report (SLA breach of a completed request) is still open; `receive-sla-alerts.puml` models open requests only. | Add the definition to backend-request-lifecycle.md in the design phase. |

## 7. Use of AI

The charter, section 4, sets the rule for the project: the agent proposes and assists, team members decide, and every AI-generated change is reviewed by a person before it is merged.

Every team member worked the same way in this phase. Each person took the decisions for their own artifacts (for example the entities and relations of the data model, the format of the behavioral models, which use cases to omit) and delegated the execution to their AI coding agent: drafting the PlantUML models, checking them against the requirement documents and preparing the review records. Each person read the output, corrected it where it was wrong or incomplete, and only then committed it.

An example from this report: the first draft of this section described only how Güney Tepeli used AI, because the agent had no information about the others. He noticed the gap when reading the draft, asked every team member how they had worked, and the section was rewritten from their answers. Some commits also record the AI agent as co-author, so the use of AI is visible in the repository history as well.

The reviews in section 4.1 add a second safeguard: no model reached this report without being checked by people other than its author, and those checks changed both models and requirements (section 4.2).
