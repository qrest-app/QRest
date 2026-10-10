# Gantt Chart

Source: activities and durations in [pert.md](pert.md); deadlines in the Project Charter, section 5.

The Gantt chart answers one question: **when is each activity done?** It places the activities of the PERT chart on the calendar, using their earliest start dates.

## 1. Chart

Colored bars are on the critical path. Diamonds are the charter milestones.

The "End" column in the chart is the last day an activity occupies. The "Finish" column in section 2 is the day after, when the next activity can start. Example: activity A occupies 22.09 to 01.10 and is finished on 02.10.

![Gantt chart](diagrams/gantt.png)

PlantUML source: [diagrams/gantt.puml](diagrams/gantt.puml)

## 2. Dates

The dates follow from the PERT calculation: day 0 is 22.09.2026, and each activity starts on its earliest start day.

| ID | Activity | Start | Finish | Days | Lead |
|---|---|---|---|---|---|
| A | Team formation and project charter | 22.09.2026 | 02.10.2026 | 10 | Güney |
| B | Requirements definition | 02.10.2026 | 11.10.2026 | 9 | Nisanur |
| C | Repository skeleton and CI/CD | 11.10.2026 | 16.10.2026 | 5 | Güney |
| D | Requirements analysis | 11.10.2026 | 18.10.2026 | 7 | Zeynep |
| E | Architecture design | 18.10.2026 | 23.10.2026 | 5 | Nisanur |
| F | Database schema and migrations | 18.10.2026 | 22.10.2026 | 4 | Zeynep |
| G | Backend core | 23.10.2026 | 02.11.2026 | 10 | Nisanur |
| H | Real-time layer | 02.11.2026 | 07.11.2026 | 5 | Nisanur |
| I | Guest app | 02.11.2026 | 10.11.2026 | 8 | Nehir |
| J | Staff and admin dashboard | 07.11.2026 | 14.11.2026 | 7 | Azra |
| K | AI triage | 02.11.2026 | 08.11.2026 | 6 | Abed |
| L | Detailed design and Software Design Report | 02.11.2026 | 08.11.2026 | 6 | Nisanur |
| M | Testing and Software Testing Report | 14.11.2026 | 21.11.2026 | 7 | Abed |
| N | Stabilization, deployment and code delivery | 21.11.2026 | 29.11.2026 | 8 | Güney |
| O | Presentation preparation | 29.11.2026 | 01.12.2026 | 2 | All |

## 3. Milestones

| Charter milestone | Deadline | Planned finish | Activity |
|---|---|---|---|
| Project Charter | 02.10.2026 | 02.10.2026 | A |
| Requirements Definition Report | 11.10.2026 | 11.10.2026 | B |
| Requirement Analysis Report | 18.10.2026 | 18.10.2026 | D |
| Software Design Report | 15.11.2026 | 08.11.2026 | L |
| Software Testing Report | 22.11.2026 | 21.11.2026 | M |
| Codebase | 30.11.2026 | 29.11.2026 | N |
| Presentation | TBA (01-02.12 or 08-09.12.2026) | 01.12.2026 | O |

## 4. Notes on reading the chart

* **Four activities run in parallel from 02.11.2026** (H, I, K, L). They all wait for the backend core (G), and each has a different lead, so the team works at full capacity in that week.
* **The midterm break is 03-04.11.2026**, inside that same week. The response is in [pert.md](pert.md), section 6.
* **Bars use earliest start dates.** Activities that are not red can start later by their slack, listed in [pert.md](pert.md), section 3.
