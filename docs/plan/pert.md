# PERT Chart

Source: work packages in [wbs.md](wbs.md); deadlines in the Project Charter, section 5.

The PERT chart answers one question: **which activity waits for which, and where is there no room for delay?** Calendar dates are in [gantt.md](gantt.md).

## 1. Activities and time estimates

Each activity has three estimates in calendar days: optimistic (O), most likely (M) and pessimistic (P). The expected time is

```
TE = (O + 4M + P) / 6
```

The formula weights the most likely value four times, so one extreme guess does not move the result much.

| ID | Activity | WBS | Predecessors | O | M | P | TE |
|---|---|---|---|---|---|---|---|
| A | Team formation and project charter | 1.1 | none | 8 | 10 | 12 | 10 |
| B | Requirements definition | 1.2, 2 | A | 7 | 9 | 11 | 9 |
| C | Repository skeleton and CI/CD | 5.1 | B | 3 | 5 | 7 | 5 |
| D | Requirements analysis | 3 | B | 5 | 7 | 9 | 7 |
| E | Architecture design | 4.1 | D | 3 | 5 | 7 | 5 |
| F | Database schema and migrations | 5.2 | C, D | 2 | 4 | 6 | 4 |
| G | Backend core | 5.3 | E, F | 7 | 10 | 13 | 10 |
| H | Real-time layer | 5.4 | G | 3 | 5 | 7 | 5 |
| I | Guest app | 5.5 | G | 5 | 8 | 11 | 8 |
| J | Staff and admin dashboard | 5.6 | H | 5 | 7 | 9 | 7 |
| K | AI triage | 5.7 | G | 4 | 6 | 8 | 6 |
| L | Detailed design and Software Design Report | 4.2, 4.3, 4.4 | G | 4 | 6 | 8 | 6 |
| M | Testing and Software Testing Report | 6 | I, J, K | 5 | 7 | 9 | 7 |
| N | Stabilization, deployment and code delivery | 7.1, 7.2 | L, M | 6 | 8 | 10 | 8 |
| O | Presentation preparation | 7.3 | N | 1 | 2 | 3 | 2 |

Why the main dependencies exist:

* **F waits for C and D.** Migrations need the repository structure (C) and the data model (D).
* **G waits for E and F.** The API is built on the agreed module boundaries (E) and on the tables (F).
* **J waits for H, I does not.** The staff queue is useless without live updates. The guest app can be built against the REST API alone and connect to the status stream later.
* **L waits for G.** The syllabus asks for class and sequence diagrams that document the important functionality in the code, so the core code has to exist first.
* **M waits for I, J and K.** End-to-end, performance and security tests run against the complete application.

## 2. Network diagram

Each node shows the activity with its expected time, earliest and latest dates and slack. Colored nodes and red arrows mark the critical path.

![PERT network](diagrams/pert.png)

PlantUML source: [diagrams/pert.puml](diagrams/pert.puml)

## 3. Schedule calculation

Day 0 is 22.09.2026, the first week of the course. All values are in calendar days from day 0.

* **ES / EF:** earliest start and earliest finish. Calculated forward: an activity starts when its latest predecessor finishes.
* **LS / LF:** latest start and latest finish that do not delay the project. Calculated backward from the project end.
* **Slack:** LS minus ES. An activity with slack 0 is on the critical path.

| ID | TE | ES | EF | LS | LF | Slack | Critical |
|---|---|---|---|---|---|---|---|
| A | 10 | 0 | 10 | 0 | 10 | 0 | yes |
| B | 9 | 10 | 19 | 10 | 19 | 0 | yes |
| C | 5 | 19 | 24 | 22 | 27 | 3 | |
| D | 7 | 19 | 26 | 19 | 26 | 0 | yes |
| E | 5 | 26 | 31 | 26 | 31 | 0 | yes |
| F | 4 | 26 | 30 | 27 | 31 | 1 | |
| G | 10 | 31 | 41 | 31 | 41 | 0 | yes |
| H | 5 | 41 | 46 | 41 | 46 | 0 | yes |
| I | 8 | 41 | 49 | 45 | 53 | 4 | |
| J | 7 | 46 | 53 | 46 | 53 | 0 | yes |
| K | 6 | 41 | 47 | 47 | 53 | 6 | |
| L | 6 | 41 | 47 | 54 | 60 | 13 | |
| M | 7 | 53 | 60 | 53 | 60 | 0 | yes |
| N | 8 | 60 | 68 | 60 | 68 | 0 | yes |
| O | 2 | 68 | 70 | 68 | 70 | 0 | yes |

## 4. Critical path

```
A -> B -> D -> E -> G -> H -> J -> M -> N -> O
10 + 9 + 7 + 5 + 10 + 5 + 7 + 7 + 8 + 2 = 70 days
```

The project ends on day 70, which is 01.12.2026, the first presentation week in the course schedule.

A delay in any activity on this path delays the project by the same amount. The other five activities (C, F, I, K, L) can be late by their slack without any effect.

### How certain is the end date?

PERT also estimates the spread of each activity: variance = ((P - O) / 6)^2. Summed over the critical path:

| Activities | P - O | Variance each | Count | Sum |
|---|---|---|---|---|
| A, B, D, E, H, J, M, N | 4 | 0.444 | 8 | 3.556 |
| G | 6 | 1.000 | 1 | 1.000 |
| O | 2 | 0.111 | 1 | 0.111 |
| **Total** | | | | **4.667** |

The standard deviation of the project duration is the square root of 4.667, about **2.2 days**. The plan has one day of margin before the testing report and one day before the codebase deadline (section 5), so the margin is smaller than the expected spread. This is the main schedule risk of the project.

## 5. Check against the charter milestones

The earliest finish of the activity that produces each deliverable must not be later than its deadline.

| Charter milestone | Deadline | Day | Produced by | Earliest finish | Margin |
|---|---|---|---|---|---|
| Project Charter | 02.10.2026 | 10 | A | day 10 | 0 days |
| Requirements Definition Report | 11.10.2026 | 19 | B | day 19 | 0 days |
| Requirement Analysis Report | 18.10.2026 | 26 | D | day 26 | 0 days |
| Software Design Report | 15.11.2026 | 54 | L | day 47 | 7 days |
| Software Testing Report | 22.11.2026 | 61 | M | day 60 | 1 day |
| Codebase | 30.11.2026 | 69 | N | day 68 | 1 day |

The first three margins are zero because those activities are planned to fill the time up to their deadline.

Activity L has 13 days of slack in the network but only 7 days before its own deadline. A fixed deadline is a stricter limit than the network slack, so the usable slack of L is 7 days.

## 6. Risks that follow from the chart

| Risk | Why it matters | Response |
|---|---|---|
| Backend core (G) takes longer than 10 days | G is the longest critical activity and has the largest spread. Four activities wait for it. | Agree on the API contract during E, so that I, J and K can start against mocked responses before G is finished. |
| The midterm break (03-04.11.2026) falls inside H | H is critical and only 5 days long. | Start the real-time layer during the last days of G, on the endpoints that are already finished. |
| One day of margin before the testing report and the codebase | Smaller than the expected spread of 2.2 days. | Write unit tests together with the code during G to K, so that M only adds end-to-end, performance and security tests. |
