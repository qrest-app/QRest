# Sequence Diagrams

The assignment asks for sequence diagrams for at least 30 % of the use cases. QRest has 21 use cases ([Requirement Specification Report](../../requirements/REPORT.md), section 3.4), so at least 7. The table below plans 9 (43 %).

Each sequence diagram shows the same flow as the behavioral model of its use case in [../../analysis/behavior/](../../analysis/behavior/README.md), split across the components of [../arch/components.md](../arch/components.md). Start from `TEMPLATE.puml` in this folder (Nisanur).

| Use case | Behavioral model | File | Owner |
|---|---|---|---|
| Log in and log out | (omitted in analysis) | `log-in-and-out.puml` | Nisanur |
| Open the guest interface with the room QR code | `open-guest-interface.puml` | `open-guest-interface.puml` | Nehir |
| Create a request | `create-request.puml` | `create-request.puml` | Nehir |
| Follow the request status live | `follow-request-status.puml` | `follow-request-status.puml` | Nehir |
| Claim or release a request | `claim-or-release-request.puml` | `claim-or-release-request.puml` | Azra |
| See the live request queue | `see-request-queue.puml` | `see-request-queue.puml` | Azra |
| See the dashboard | `see-dashboard.puml` | `see-dashboard.puml` | Azra |
| Suggest category, priority and assignee | `suggest-triage.puml` | `suggest-triage.puml` | Abed |
| Receive SLA alerts | `receive-sla-alerts.puml` | `receive-sla-alerts.puml` | Abed |
