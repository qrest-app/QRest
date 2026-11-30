# Requirement Specification Report

| | |
|---|---|
| Course | CMPE 331 Software Engineering Concepts, Fall 2026-2027 |
| Project | QRest |
| Team | Güney Tepeli, Nisanur Kaptan, Nehir Artut, Azra Bilgili, Zeynep Nil Aksoylu, Abed Bikbachi |
| Repository | https://github.com/Guney-Tepeli/QRest |
| Branch | `requirements_work` |
| Date | 08.10.2026 |

This report gathers the artifacts of the Software Requirements Definition phase. It does not repeat them; each section summarises one artifact group and links to the files in the repository.

## 1. Introduction

QRest is a web application for hotel service requests. A guest scans the QR code in the room and creates a request in the browser, without an app and without a login. The request appears in real time on the screen of the responsible staff, and the guest follows its status live. The full description is in the [Project Charter](../CHARTER.MD).

### What this deliverable contains

| Artifact | Location | Prepared by |
|---|---|---|
| Project plan: WBS, PERT and Gantt | [`docs/plan/`](../plan/README.md) | Güney Tepeli |
| Requirement definitions: 62 user stories in 10 documents | [`docs/requirements/`](README.md) | Nisanur Kaptan (9 documents), Güney Tepeli (CI/CD) |
| Use case diagram | [`docs/requirements/diagrams/`](diagrams/use-case.puml) | Güney Tepeli |
| Functional tests: one test file per user story | [`tests/functional/`](../../tests/functional), [`tests/frontend/`](../../tests/frontend) | Abed Bikbachi (57 stories), Güney Tepeli (CI/CD) |
| Non-functional tests: security, reliability, load | [`tests/nonfunctional/`](../../tests/nonfunctional), [`tests/load/`](../../tests/load) | Abed Bikbachi |
| Boilerplate code for the tests | [`src/`](../../src/README.md) | Abed Bikbachi |
| This report | `docs/requirements/REPORT.md` | Güney Tepeli |

### Summary in numbers

| | |
|---|---|
| Requirement documents | 10 |
| User stories | 62 |
| Acceptance scenarios (Given / When / Then) | 153 |
| Recorded design decisions | 45 |
| Use cases in the use case diagram | 21, for 5 actors |
| Test files for user stories | 62 (one per story) |
| Non-functional test files | 2 Jest files and 3 k6 scripts |
| Test result | 157 failing, 42 planned (`test.todo`), 1 passing |

The tests fail on purpose: the features are not built yet. Section 4 explains the result.

## 2. Project plan

The plan has three documents. Each one is built from the one before it.

| Document | Question it answers |
|---|---|
| [wbs.md](../plan/wbs.md) | What has to be produced? |
| [pert.md](../plan/pert.md) | Which activity waits for which, and where is there no room for delay? |
| [gantt.md](../plan/gantt.md) | When is each activity done? |

The diagrams are written in PlantUML. The sources are in [`docs/plan/diagrams/`](../plan/diagrams).

### 2.1 Work Breakdown Structure

Seven branches and 32 work packages. Branches 2 to 6 each end with one of the graded deliverables in the charter. Content and owners of each package are in [wbs.md](../plan/wbs.md), section 2.

![Work breakdown structure](../plan/diagrams/wbs.png)

### 2.2 PERT chart

The work packages are grouped into 15 activities. Each activity has an optimistic, a most likely and a pessimistic estimate, and the expected time is `(O + 4M + P) / 6`.

![PERT network](../plan/diagrams/pert.png)

* **Critical path:** A, B, D, E, G, H, J, M, N, O. It is 70 days long and ends on 01.12.2026, the first presentation week.
* **Standard deviation of the project duration:** about 2.2 days.
* **Margin:** every charter milestone is met. The margin is one day before the Software Testing Report and one day before the Codebase deadline, which is smaller than the standard deviation. This is the main schedule risk; the responses are in [pert.md](../plan/pert.md), section 6.

### 2.3 Gantt chart

The Gantt chart places the PERT activities on the calendar, using their earliest start dates.

![Gantt chart](../plan/diagrams/gantt.png)

### 2.4 Alignment with the charter milestones

| Charter milestone | Deadline | Planned finish | Activity |
|---|---|---|---|
| Project Charter | 02.10.2026 | 02.10.2026 | A |
| Requirements Definition Report | 11.10.2026 | 11.10.2026 | B |
| Requirement Analysis Report | 18.10.2026 | 18.10.2026 | D |
| Software Design Report | 15.11.2026 | 08.11.2026 | L |
| Software Testing Report | 22.11.2026 | 21.11.2026 | M |
| Codebase | 30.11.2026 | 29.11.2026 | N |

## 3. Requirement definitions

### 3.1 Format

The requirements are written as **user stories with acceptance scenarios in Given / When / Then form** (a BDD format). Each requirement document has the same three parts:

1. **User stories.** Who wants what, and why. Example: *as a staff member, I want to claim a request of my department, so that the guest and my colleagues know I am handling it.*
2. **Scenarios.** Concrete, testable cases of a story. Each scenario maps to a test case, either executable or planned (section 4.3).
3. **Design decisions.** Points the charter leaves open, each with the decision taken and its reason. Example: a guest can see finished requests of the room for 24 hours only, because the QR token belongs to the room and the next guest holds the same token.

### 3.2 Documents

| Document | Topic | Stories | Scenarios | Design decisions |
|---|---|---|---|---|
| [backend-qr-access.md](backend-qr-access.md) | QR-Based Guest Access | 4 | 11 | 3 |
| [backend-auth.md](backend-auth.md) | Authentication and Authorization | 5 | 11 | 4 |
| [backend-request-lifecycle.md](backend-request-lifecycle.md) | Request Lifecycle | 11 | 21 | 6 |
| [backend-realtime.md](backend-realtime.md) | Real-Time Updates | 6 | 12 | 4 |
| [request-form.md](request-form.md) | Guest Request Form | 4 | 11 | 4 |
| [manager-dashboard.md](manager-dashboard.md) | Manager Dashboard | 7 | 15 | 4 |
| [hotel-administration.md](hotel-administration.md) | Hotel Administration | 5 | 18 | 4 |
| [ai-triage.md](ai-triage.md) | AI-Assisted Request Triage | 6 | 17 | 5 |
| [i18n-accessibility.md](i18n-accessibility.md) | Languages and Accessibility | 9 | 20 | 5 |
| [cicd-deployment.md](cicd-deployment.md) | CI/CD and Deployment | 5 | 17 | 6 |
| **Total** | | **62** | **153** | **45** |

### 3.3 Coverage of the charter scope

Each In-Scope item of the charter, section 3, and the documents that define it.

| Charter In-Scope item | Defined in |
|---|---|
| QR-based guest access | [backend-qr-access.md](backend-qr-access.md) |
| Guest request flow | [request-form.md](request-form.md) |
| Request lifecycle management | [backend-request-lifecycle.md](backend-request-lifecycle.md) |
| Real-time staff request queue | [backend-realtime.md](backend-realtime.md) |
| Authentication and role-based authorization | [backend-auth.md](backend-auth.md) |
| Guest rating | [backend-request-lifecycle.md](backend-request-lifecycle.md), US-LC-08 |
| Manager dashboard | [manager-dashboard.md](manager-dashboard.md) |
| Priority and SLA tracking | US-LC-11, US-RT-06, US-DASH-05, US-ADMIN-03 |
| AI-assisted request triage | [ai-triage.md](ai-triage.md) |
| Hotel administration | [hotel-administration.md](hotel-administration.md) |
| Turkish and English interface, accessibility | [i18n-accessibility.md](i18n-accessibility.md) |
| CI/CD and deployment | [cicd-deployment.md](cicd-deployment.md) |

No story covers an item of the charter's Out-of-Scope list.

### 3.4 Use case diagram

The diagram shows what each actor does with the system. The PlantUML source is in [diagrams/use-case.puml](diagrams/use-case.puml).

![Use case diagram](diagrams/use-case.png)

* **Actors:** Guest, Staff, Manager and Admin use the system. The AI model is an external system that the triage step calls.
* **Admin and Manager:** the arrow from Admin to Manager is a generalization. An admin can do everything a manager can ([backend-auth.md](backend-auth.md), section 1).
* **Include:** creating a request always runs the triage step, so "Create a request" includes "Suggest category, priority and assignee".

Each use case and the user stories that define it:

| Use case | Actor | User stories |
|---|---|---|
| Open the guest interface with the room QR code | Guest | US-QR-01, US-QR-02 |
| Create a request | Guest | US-FORM-01, US-FORM-02, US-FORM-03, US-FORM-04, US-LC-01 |
| Follow the request status live | Guest | US-RT-04 |
| Cancel a request | Guest | US-LC-06 |
| Rate a completed request | Guest | US-LC-08 |
| Choose the language | Guest | US-I18N-01, US-I18N-02 |
| Suggest category, priority and assignee | AI model (included by "Create a request") | US-AI-01, US-AI-03, US-AI-04 |
| Log in and log out | Staff, Manager, Admin | US-AUTH-01, US-AUTH-02, US-AUTH-03 |
| See the live request queue | Staff, Manager | US-RT-01, US-RT-02, US-RT-03 |
| Claim or release a request | Staff | US-LC-02, US-LC-04 |
| Start and complete a request | Staff | US-LC-03 |
| Change the priority | Staff, Manager | US-AI-02 |
| Reassign a request | Manager | US-LC-05 |
| Cancel any open request | Manager | US-LC-07 |
| Correct the category | Manager | US-AI-02 |
| See the dashboard | Manager | US-DASH-01, US-DASH-02, US-DASH-03, US-DASH-04, US-DASH-05, US-DASH-06 |
| Receive SLA alerts | Manager | US-LC-11, US-RT-06 |
| Manage rooms | Admin | US-ADMIN-01 |
| Manage staff accounts | Admin | US-ADMIN-02 |
| Manage categories | Admin | US-ADMIN-03 |
| Print room QR codes | Admin | US-QR-03, US-ADMIN-04 |

40 of the 62 user stories appear in the table. The other 22 are not actions of an actor; they are rules and quality requirements that apply across the use cases: access control and data protection (US-QR-04, US-AUTH-04, US-AUTH-05, US-RT-05, US-DASH-07, US-ADMIN-05, US-AI-05), data integrity (US-LC-09, US-LC-10), AI quality (US-AI-06), languages and accessibility (US-I18N-03, US-I18N-04, US-A11Y-01 to 05) and the pipeline (US-CICD-01 to 05).

## 4. Functional tests

### 4.1 Approach

The tests are written before the code (test-first). Each test asserts the behaviour that a scenario requires and runs against empty stubs in [`src/`](../../src/README.md). Every stub route exists and returns an empty HTTP 200, so a test fails on the real mismatch it checks, for example `expected 403, got 200`, and does not crash on a missing import. When a feature is implemented, its tests turn from red to green.

* **Tools:** Jest and Supertest, as named in the charter.
* **Structure:** one test file per user story, named after the story ID. Each scenario is one test case, or one row of a parameterized test.
* **Details:** [tests/README.md](../../tests/README.md).

To run the tests:

```bash
npm install
npm test
```

### 4.2 Result

Measured on the `requirements_work` branch on 08.10.2026.

| | Test files | Failing | Planned (`test.todo`) | Passing |
|---|---|---|---|---|
| User story tests, backend and pipeline ([`tests/functional/`](../../tests/functional)) | 53 | 145 | 23 | 1 |
| User story tests, frontend ([`tests/frontend/`](../../tests/frontend)) | 9 | 1 | 19 | 0 |
| Non-functional tests ([`tests/nonfunctional/`](../../tests/nonfunctional)) | 2 | 11 | 0 | 0 |
| **Total** | **64** | **157** | **42** | **1** |

* No test file crashes. 156 of the 157 failures are assertion failures; the exception is in section 6, item 4.
* The one passing test checks the test data of US-LC-09 (the size of the forbidden-transition list), not the product.
* The number of tests is higher than the number of scenarios, because some scenarios are split into several cases. US-LC-09 has one scenario and 22 parameterized cases, one for each forbidden state transition.

### 4.3 Planned tests

42 cases are recorded as `test.todo`. A `test.todo` is listed by Jest but does not run, so it neither fails nor passes. They are cases that the current tools cannot test honestly. Supertest only sends HTTP requests, and a Jest test cannot observe a pipeline run:

| Kind | Why not Supertest | Tool that will be used |
|---|---|---|
| Real-time delivery (Socket.IO, SSE) | Needs a running server and a connected client | `socket.io-client` and `EventSource` integration tests; latency by k6 |
| Interface, languages, accessibility | Needs a rendered page | Vitest with React Testing Library, Playwright with axe-core |
| Checks that need real infrastructure | Needs a database, an image decoder or a PDF parser | Integration tests |
| Pipeline and deployment behaviour | Needs a real pipeline run or two deployed environments | Checked on pipeline runs and on the deployed environments |

Writing these cases with Supertest against stubs would show coverage that does not exist. The consequence for the stories is in section 4.4.

### 4.4 Traceability: user story to test

Status of each story:

| Status | Meaning | Stories |
|---|---|---|
| Failing | Every case of the story is an executable test that fails now | 38 |
| Failing, part planned | At least one executable failing test, and at least one planned case | 11 |
| Planned | Only planned cases; no executable test yet | 13 |

"Scen." is the number of scenarios in the requirement document. "Failing" and "Planned" are numbers of test cases.


**QR-Based Guest Access** ([backend-qr-access.md](backend-qr-access.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-QR-01 | Open the guest interface by scanning | 4 | [US-QR-01.test.js](../../tests/functional/US-QR-01.test.js) | 5 | 0 | Failing |
| US-QR-02 | Act only for my own room | 4 | [US-QR-02.test.js](../../tests/functional/US-QR-02.test.js) | 4 | 0 | Failing |
| US-QR-03 | Generate the QR token of a room | 2 | [US-QR-03.test.js](../../tests/functional/US-QR-03.test.js) | 2 | 0 | Failing |
| US-QR-04 | Keep the signing key secret | 1 | [US-QR-04.test.js](../../tests/functional/US-QR-04.test.js) | 1 | 0 | Failing |

**Authentication and Authorization** ([backend-auth.md](backend-auth.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-AUTH-01 | Log in | 2 | [US-AUTH-01.test.js](../../tests/functional/US-AUTH-01.test.js) | 3 | 0 | Failing |
| US-AUTH-02 | Stay logged in | 3 | [US-AUTH-02.test.js](../../tests/functional/US-AUTH-02.test.js) | 3 | 0 | Failing |
| US-AUTH-03 | Log out | 1 | [US-AUTH-03.test.js](../../tests/functional/US-AUTH-03.test.js) | 1 | 0 | Failing |
| US-AUTH-04 | Access only what my role permits | 3 | [US-AUTH-04.test.js](../../tests/functional/US-AUTH-04.test.js) | 3 | 0 | Failing |
| US-AUTH-05 | Keep passwords safe | 2 | [US-AUTH-05.test.js](../../tests/functional/US-AUTH-05.test.js) | 1 | 1 | Failing, part planned |

**Request Lifecycle** ([backend-request-lifecycle.md](backend-request-lifecycle.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-LC-01 | Create a request | 2 | [US-LC-01.test.js](../../tests/functional/US-LC-01.test.js) | 2 | 0 | Failing |
| US-LC-02 | Claim a request | 3 | [US-LC-02.test.js](../../tests/functional/US-LC-02.test.js) | 3 | 0 | Failing |
| US-LC-03 | Start and complete work | 3 | [US-LC-03.test.js](../../tests/functional/US-LC-03.test.js) | 3 | 0 | Failing |
| US-LC-04 | Release a request | 1 | [US-LC-04.test.js](../../tests/functional/US-LC-04.test.js) | 1 | 0 | Failing |
| US-LC-05 | Reassign a request | 1 | [US-LC-05.test.js](../../tests/functional/US-LC-05.test.js) | 1 | 0 | Failing |
| US-LC-06 | Cancel a request as a guest | 3 | [US-LC-06.test.js](../../tests/functional/US-LC-06.test.js) | 3 | 0 | Failing |
| US-LC-07 | Cancel a request as a manager | 1 | [US-LC-07.test.js](../../tests/functional/US-LC-07.test.js) | 3 | 0 | Failing |
| US-LC-08 | Rate a completed request | 3 | [US-LC-08.test.js](../../tests/functional/US-LC-08.test.js) | 4 | 0 | Failing |
| US-LC-09 | Reject invalid status changes | 1 | [US-LC-09.test.js](../../tests/functional/US-LC-09.test.js) | 22 | 0 | Failing |
| US-LC-10 | Keep a history of every status change | 2 | [US-LC-10.test.js](../../tests/functional/US-LC-10.test.js) | 2 | 0 | Failing |
| US-LC-11 | See requests that exceed their SLA | 1 | [US-LC-11.test.js](../../tests/functional/US-LC-11.test.js) | 1 | 0 | Failing |

**Real-Time Updates** ([backend-realtime.md](backend-realtime.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-RT-01 | See new requests without refreshing | 3 | [US-RT-01.test.js](../../tests/functional/US-RT-01.test.js) | 0 | 3 | Planned |
| US-RT-02 | See what my colleagues do | 1 | [US-RT-02.test.js](../../tests/functional/US-RT-02.test.js) | 0 | 1 | Planned |
| US-RT-03 | Catch up after losing the connection | 2 | [US-RT-03.test.js](../../tests/functional/US-RT-03.test.js) | 0 | 2 | Planned |
| US-RT-04 | Follow my request live | 2 | [US-RT-04.test.js](../../tests/functional/US-RT-04.test.js) | 0 | 2 | Planned |
| US-RT-05 | Only identified clients may listen | 2 | [US-RT-05.test.js](../../tests/functional/US-RT-05.test.js) | 1 | 1 | Failing, part planned |
| US-RT-06 | Be alerted when a request is late | 2 | [US-RT-06.test.js](../../tests/functional/US-RT-06.test.js) | 0 | 2 | Planned |

**Guest Request Form** ([request-form.md](request-form.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-FORM-01 | Choose a category | 2 | [US-FORM-01.test.js](../../tests/functional/US-FORM-01.test.js) | 2 | 0 | Failing |
| US-FORM-02 | Describe what I need | 2 | [US-FORM-02.test.js](../../tests/functional/US-FORM-02.test.js) | 4 | 0 | Failing |
| US-FORM-03 | Attach a photo | 4 | [US-FORM-03.test.js](../../tests/functional/US-FORM-03.test.js) | 4 | 1 | Failing, part planned |
| US-FORM-04 | Submit and get a confirmation | 3 | [US-FORM-04.test.js](../../tests/functional/US-FORM-04.test.js) | 2 | 1 | Failing, part planned |

**Manager Dashboard** ([manager-dashboard.md](manager-dashboard.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-DASH-01 | See how fast the hotel responds | 2 | [US-DASH-01.test.js](../../tests/functional/US-DASH-01.test.js) | 2 | 0 | Failing |
| US-DASH-02 | See what guests ask for and when | 2 | [US-DASH-02.test.js](../../tests/functional/US-DASH-02.test.js) | 2 | 0 | Failing |
| US-DASH-03 | See how satisfied guests are | 2 | [US-DASH-03.test.js](../../tests/functional/US-DASH-03.test.js) | 2 | 0 | Failing |
| US-DASH-04 | Compare staff workload and results | 2 | [US-DASH-04.test.js](../../tests/functional/US-DASH-04.test.js) | 2 | 0 | Failing |
| US-DASH-05 | See how often targets are missed | 1 | [US-DASH-05.test.js](../../tests/functional/US-DASH-05.test.js) | 1 | 0 | Failing |
| US-DASH-06 | Narrow the numbers down | 5 | [US-DASH-06.test.js](../../tests/functional/US-DASH-06.test.js) | 5 | 0 | Failing |
| US-DASH-07 | Keep the dashboard for managers | 1 | [US-DASH-07.test.js](../../tests/functional/US-DASH-07.test.js) | 2 | 0 | Failing |

**Hotel Administration** ([hotel-administration.md](hotel-administration.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-ADMIN-01 | Manage rooms | 3 | [US-ADMIN-01.test.js](../../tests/functional/US-ADMIN-01.test.js) | 3 | 0 | Failing |
| US-ADMIN-02 | Manage staff accounts | 7 | [US-ADMIN-02.test.js](../../tests/functional/US-ADMIN-02.test.js) | 7 | 0 | Failing |
| US-ADMIN-03 | Manage request categories | 4 | [US-ADMIN-03.test.js](../../tests/functional/US-ADMIN-03.test.js) | 6 | 0 | Failing |
| US-ADMIN-04 | Print room QR codes | 3 | [US-ADMIN-04.test.js](../../tests/functional/US-ADMIN-04.test.js) | 3 | 2 | Failing, part planned |
| US-ADMIN-05 | Keep administration for admins | 1 | [US-ADMIN-05.test.js](../../tests/functional/US-ADMIN-05.test.js) | 2 | 0 | Failing |

**AI-Assisted Request Triage** ([ai-triage.md](ai-triage.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-AI-01 | Suggest a category and a priority | 4 | [US-AI-01.test.js](../../tests/functional/US-AI-01.test.js) | 4 | 0 | Failing |
| US-AI-02 | Use the suggestion without losing control | 4 | [US-AI-02.test.js](../../tests/functional/US-AI-02.test.js) | 4 | 0 | Failing |
| US-AI-03 | Suggest who should take the request | 3 | [US-AI-03.test.js](../../tests/functional/US-AI-03.test.js) | 3 | 0 | Failing |
| US-AI-04 | Keep working when the model does not | 3 | [US-AI-04.test.js](../../tests/functional/US-AI-04.test.js) | 3 | 0 | Failing |
| US-AI-05 | Protect guest data | 1 | [US-AI-05.test.js](../../tests/functional/US-AI-05.test.js) | 1 | 0 | Failing |
| US-AI-06 | Know how good the suggestions are | 2 | [US-AI-06.test.js](../../tests/functional/US-AI-06.test.js) | 1 | 1 | Failing, part planned |

**Languages and Accessibility** ([i18n-accessibility.md](i18n-accessibility.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-I18N-01 | Use the interface in my language | 4 | [US-I18N-01.test.js](../../tests/frontend/US-I18N-01.test.js) | 0 | 4 | Planned |
| US-I18N-02 | Nothing is left untranslated | 3 | [US-I18N-02.test.js](../../tests/frontend/US-I18N-02.test.js) | 1 | 2 | Failing, part planned |
| US-I18N-03 | See what the guest actually wrote | 1 | [US-I18N-03.test.js](../../tests/frontend/US-I18N-03.test.js) | 0 | 1 | Planned |
| US-I18N-04 | Read dates and times the local way | 1 | [US-I18N-04.test.js](../../tests/frontend/US-I18N-04.test.js) | 0 | 1 | Planned |
| US-A11Y-01 | Understand every button | 2 | [US-A11Y-01.test.js](../../tests/frontend/US-A11Y-01.test.js) | 0 | 2 | Planned |
| US-A11Y-02 | Use the interface without a mouse or without sight | 3 | [US-A11Y-02.test.js](../../tests/frontend/US-A11Y-02.test.js) | 0 | 3 | Planned |
| US-A11Y-03 | Notice a new request without sound | 1 | [US-A11Y-03.test.js](../../tests/frontend/US-A11Y-03.test.js) | 0 | 1 | Planned |
| US-A11Y-04 | Read the screen in real conditions | 4 | [US-A11Y-04.test.js](../../tests/frontend/US-A11Y-04.test.js) | 0 | 4 | Planned |
| US-A11Y-05 | Catch accessibility problems automatically | 1 | [US-A11Y-05.test.js](../../tests/frontend/US-A11Y-05.test.js) | 0 | 1 | Planned |

**CI/CD and Deployment** ([cicd-deployment.md](cicd-deployment.md))

| Story | Title | Scen. | Test file | Failing | Planned | Status |
|---|---|---|---|---|---|---|
| US-CICD-01 | Run the tests on every change | 4 | [US-CICD-01.test.js](../../tests/functional/US-CICD-01.test.js) | 1 | 3 | Failing, part planned |
| US-CICD-02 | Deploy without manual steps | 4 | [US-CICD-02.test.js](../../tests/functional/US-CICD-02.test.js) | 3 | 1 | Failing, part planned |
| US-CICD-03 | Know whether the application is running | 3 | [US-CICD-03.test.js](../../tests/functional/US-CICD-03.test.js) | 2 | 1 | Failing, part planned |
| US-CICD-04 | Find out what happened from the logs | 3 | [US-CICD-04.test.js](../../tests/functional/US-CICD-04.test.js) | 3 | 0 | Failing |
| US-CICD-05 | Keep staging and production apart | 3 | [US-CICD-05.test.js](../../tests/functional/US-CICD-05.test.js) | 2 | 1 | Failing, part planned |

Total: 62 stories, 153 scenarios, 146 failing and 42 planned test cases.

## 5. Non-functional tests

The non-functional requirements are the numeric targets and the security rules recorded as design decisions in the requirement documents. Each test below is linked to the decision or story it checks.

### 5.1 Security ([security.test.js](../../tests/nonfunctional/security.test.js))

| Test | Requirement |
|---|---|
| Login does not reveal whether a username exists | US-AUTH-01, scenario 1.2 |
| A tampered JWT with the role changed to admin is rejected | US-AUTH-04, scenario 4.3 |
| Protected endpoints reject requests without credentials | US-AUTH-04, scenario 4.1 |
| The QR signing key never appears in a response | US-QR-04 |
| No response contains a password or a password hash | US-AUTH-05, scenario 5.2 |
| The room is taken from the token, not from the request body | D-QR-2 |
| A description that looks like SQL or script is stored as plain text | [request-form.md](request-form.md), US-FORM-02 |
| A tampered QR token is refused before a request is created | US-QR-01, scenario 1.2 |

### 5.2 Reliability ([reliability.test.js](../../tests/nonfunctional/reliability.test.js))

| Test | Requirement |
|---|---|
| A form submitted twice creates exactly one request | US-FORM-04, scenario 4.2 |
| Two concurrent claims leave exactly one owner | US-LC-02, scenario 2.3 |
| Request creation stays under 5 seconds when the AI path runs | US-AI-04, scenario 4.3 |

All 11 tests in 5.1 and 5.2 run and fail against the stubs.

### 5.3 Load ([`tests/load/`](../../tests/load))

The performance targets are k6 scripts with thresholds. They need a running backend, so they cannot be run yet.

| Script | Target | Threshold | Requirement |
|---|---|---|---|
| [realtime-socketio.k6.js](../../tests/load/realtime-socketio.k6.js) | An event reaches connected clients within 2 seconds, with 50 staff clients | 95th percentile below 2 s | D-RT-1 |
| [dashboard.k6.js](../../tests/load/dashboard.k6.js) | The dashboard answers within 2 seconds for a period with 10,000 requests | 95th percentile below 2 s | D-DASH-4 |
| [request-create.k6.js](../../tests/load/request-create.k6.js) | The guest gets a confirmation within 5 seconds | 95th percentile below 2 s, 99th below 5 s | US-AI-04, scenario 4.3 |

## 6. Open items

Known gaps of this deliverable and what will be done about each.

| # | Item | Plan |
|---|---|---|
| 1 | 13 stories have only planned tests: US-RT-01, 02, 03, 04, 06; US-I18N-01, 03, 04; US-A11Y-01 to 05. | Executable tests are written when the real-time layer and the interfaces exist (PERT activities H, I, J). The reason is in section 4.3. |
| 2 | The pipeline does not exist yet. The list of expected failures is defined as a requirement (D-CICD-1), but how the pipeline keeps and checks that list is not designed. | Designed in the Software Design phase and built with the repository skeleton (PERT activity C). Until then the failing tests are run by hand. |
| 3 | The stubs in `src/` are Express and JavaScript; the charter names NestJS and TypeScript. | The stubs are temporary. The tests depend only on the `createApp()` function, so the NestJS application is placed behind it. |
| 4 | US-I18N-02, scenario 2.1, fails with a missing-file error (`ENOENT`), not with an assertion. | The test will first assert that the locale files exist. |
| 5 | An SLA breach is defined for open requests only (US-LC-11), but the dashboard also counts completed requests in the breach rate (US-DASH-05). | Add the definition for completed requests to the lifecycle document. |
| 6 | US-AI-02, scenario 2.3, asks for a history record of a category change, but US-LC-10 describes history records for status changes only. | Define the record for a category change in the lifecycle document. |
| 7 | The k6 scripts cannot run without a backend. | First run in the testing phase (PERT activity M). |

## 7. Use of AI

The charter, section 4 ("AI Agents in the Development Process"), sets the rule for this project: the agent proposes and assists, team members decide, and every AI-generated change is reviewed by a person before it is merged. This section records how the rule was applied in this phase.

| Team member | Work in this phase | How the AI agent was used |
|---|---|---|
| Güney Tepeli | Project plan, CI/CD requirements and their tests, this report | Took the decisions himself and delegated the execution to his AI coding agent. Examples of his decisions: PlantUML instead of Mermaid for the plan diagrams, which estimates and owners to keep, and which gaps to report as open items. The agent drafted the documents, generated the diagrams, calculated the PERT schedule and built the traceability tables. He reviewed the output before each commit. |
| Nisanur Kaptan | User stories and design decisions, backend | Used an AI coding agent as an assistant, not as the author. For architectural questions (module boundaries, the request state machine, the real-time layer) she asked the agent for alternatives with their trade-offs, checked them against the official documentation and chose the option that fits the project. Only simple, repetitive code is delegated (boilerplate, DTOs, basic test scaffolding), and every generated line is reviewed. The core business logic and all final design decisions are hers. |
| Abed Bikbachi | Functional and non-functional tests, stubs | Used an AI coding agent as an assistant for the test suite. The rules were fixed first: one file per user story, one case per scenario, a test must fail on an assertion and never crash, and a case that the tool cannot test honestly is recorded as planned and not faked. The agent generated the repetitive test code under these rules. He ran the suite and checked the result before pushing; the commit names the agent as co-author. |

The test suite was run again and reviewed by Güney Tepeli in pull request #2 before it was merged into `requirements_work`.

### Errors of the AI agent caught in this phase

| Error | How it was found | Result |
|---|---|---|
| A generated test (US-I18N-02, scenario 2.1) fails with a missing-file error, although the rule of the suite is that tests fail on assertions only. | The suite was run again during the review of pull request #2. | Recorded as open item 4. |
| The first draft of this report linked the requirements folder with the target `.`, which rendered as an empty table cell. | Güney Tepeli noticed the empty cell when reading the draft. | The link now points to the folder index. |
| The first draft of this report stated that every scenario maps to a test, although some cases were only planned. | Final check of the report against the test results. | The sentence was corrected, and planned cases are counted separately in section 4. |
