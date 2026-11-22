# Work Breakdown Structure (WBS)

Source: Project Charter, section 3 (In-Scope) and section 5 (Project Milestones); course syllabus, "Project Deliverables".

The WBS answers one question: **what has to be produced?** It lists deliverables, not dates and not order. Dependencies are in [pert.md](pert.md) and dates are in [gantt.md](gantt.md).

Each top-level branch from 2 to 6 ends with one of the graded deliverables in the charter milestone table.

## 1. Diagram

The diagram shows every work package. Content and owners are in section 2.

![Work breakdown structure](diagrams/wbs.png)

PlantUML source: [diagrams/wbs.puml](diagrams/wbs.puml)

## 2. Work packages

"Lead" is the person who makes sure the package is finished. It follows the roles in the charter, section 2. Other team members contribute to a package when needed.

| ID | Work package | Content | Lead |
|---|---|---|---|
| **1** | **Project Management** | | |
| 1.1 | Project charter | Purpose, roles, scope, technology stack, milestones | Güney |
| 1.2 | Project plan | WBS, PERT and Gantt diagrams | Güney |
| 1.3 | Work tracking | GitHub Projects board, task cards, branching and pull request flow | Güney |
| 1.4 | Reviews and communication | Pull request reviews and peer scoring (Güney); contact with the instructor and the TA (Nisanur, team contact since 2026-11-22) | Güney, Nisanur |
| **2** | **Requirements Definition** | | |
| 2.1 | User stories | Stories with Given / When / Then scenarios for every In-Scope item | Nisanur |
| 2.2 | Functional tests | At least one failing test per user story, with boilerplate code under `src/` | Abed |
| 2.3 | Non-functional test cases | Test cases for response time, load and security requirements | Abed |
| 2.4 | Requirement Specification Report | Markdown report that gathers 1.2, 2.1, 2.2 and 2.3 | Güney |
| **3** | **Requirements Analysis** | | |
| 3.1 | Domain model | Main concepts of the hotel request domain and their relations | Zeynep |
| 3.2 | Data model | Entity-relationship diagram | Zeynep |
| 3.3 | Behavioral models | Process or data flow models for the main execution flows | Nisanur |
| 3.4 | Requirement Analysis Report | Markdown report that gathers 3.1 to 3.3 | Güney |
| **4** | **Software Design** | | |
| 4.1 | Architecture diagrams | Components and the interfaces between them | Nisanur |
| 4.2 | Class and sequence diagrams | Static and dynamic models of the important functionality | Nisanur |
| 4.3 | Non-functional design decisions | Decisions on security, performance and availability, and the tools used for them | Nisanur |
| 4.4 | Software Design Report | Markdown report that gathers 4.1 to 4.3 | Güney |
| **5** | **Implementation** | | |
| 5.1 | Infrastructure and CI/CD | Monorepo, Docker, GitHub Actions pipelines, cloud environments | Güney |
| 5.2 | Database | Prisma schema, migrations, indexes, seed data | Zeynep |
| 5.3 | Backend core | Authentication and roles, QR token access, request lifecycle API | Nisanur |
| 5.4 | Real-time layer | Socket.IO for staff, Server-Sent Events for guests, SLA alerts | Nisanur |
| 5.5 | Guest app | QR entry, request form with photo, live status, rating, Turkish and English | Nehir |
| 5.6 | Staff and admin dashboard | Live request queue, manager dashboard, hotel administration, QR printing | Azra |
| 5.7 | AI triage | Category, priority and assignee suggestion, rule-based fallback | Abed |
| **6** | **Testing** | | |
| 6.1 | Unit and integration tests | Tests linked to requirements, code coverage | Abed |
| 6.2 | End-to-end tests | Playwright tests of the main user flows | Abed |
| 6.3 | Performance tests | k6 load tests against the real-time delivery target | Abed |
| 6.4 | Security analysis | SonarQube analysis, penetration tests, handling of the reported issues | Abed |
| 6.5 | Software Testing Report | Markdown report that gathers 6.1 to 6.4 | Güney |
| **7** | **Delivery** | | |
| 7.1 | Staging and production deployment | Deployed application with health checks and logging | Güney |
| 7.2 | Code delivery | Zipped code, documentation and deployment definitions | Güney |
| 7.3 | Presentation | Walkthrough, workflow, design decisions, tests, AI pipeline | All |

## 3. Link to the charter milestones

| Charter milestone | Deadline | WBS branch that produces it |
|---|---|---|
| Project Charter | 02.10.2026 | 1.1 |
| Requirements Definition Report | 11.10.2026 | 2 (report: 2.4) |
| Requirement Analysis Report | 18.10.2026 | 3 (report: 3.4) |
| Software Design Report | 15.11.2026 | 4 (report: 4.4) |
| Software Testing Report | 22.11.2026 | 6 (report: 6.5) |
| Codebase | 30.11.2026 | 5 and 7.1, 7.2 |
| Presentation | TBA | 7.3 |
