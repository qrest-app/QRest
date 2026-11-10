# Behavioral Models

One model per use case of the use case diagram ([Requirement Specification Report](../../requirements/REPORT.md), section 3.4). Start from `TEMPLATE.puml` in this folder.

A use case marked "may be omitted" is simple enough to leave out if time is short.

## Request lifecycle

| Model | File | Owner |
|---|---|---|
| Request lifecycle (state diagram) | `request-lifecycle.puml` | Nisanur |

## Guest interface

| Use case | File | Owner |
|---|---|---|
| Open the guest interface with the room QR code | `open-guest-interface.puml` | Nehir |
| Create a request | `create-request.puml` | Nehir |
| Follow the request status live | `follow-request-status.puml` | Nehir |
| Cancel a request | `cancel-request.puml` | Nehir |
| Rate a completed request | `rate-request.puml` | Nehir |
| Choose the language (may be omitted) | `choose-language.puml` | Nehir |

## Request triage

| Use case | File | Owner |
|---|---|---|
| Suggest category, priority and assignee | `suggest-triage.puml` | Abed |

## Staff interface

| Use case | File | Owner |
|---|---|---|
| Log in and log out (may be omitted) | `log-in-and-out.puml` | Azra |
| See the live request queue | `see-request-queue.puml` | Azra |
| Claim or release a request | `claim-or-release-request.puml` | Azra |
| Start and complete a request | `start-and-complete-request.puml` | Azra |
| Change the priority | `change-priority.puml` | Azra |

## Management

| Use case | File | Owner |
|---|---|---|
| Reassign a request | `reassign-request.puml` | Azra |
| Cancel any open request | `cancel-open-request.puml` | Azra |
| Correct the category | `correct-category.puml` | Azra |
| See the dashboard | `see-dashboard.puml` | Azra |
| Receive SLA alerts | `receive-sla-alerts.puml` | Azra |

## Administration

| Use case | File | Owner |
|---|---|---|
| Manage rooms (may be omitted) | `manage-rooms.puml` | Azra |
| Manage staff accounts | `manage-staff-accounts.puml` | Azra |
| Manage categories | `manage-categories.puml` | Azra |
| Print room QR codes | `print-qr-codes.puml` | Azra |
