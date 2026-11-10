# Software Design

Artifacts of the Software Design phase. They build on the requirements in [`docs/requirements/`](../requirements/README.md) and the analysis models in [`docs/analysis/`](../analysis/README.md).

| Folder | Content |
|---|---|
| [arch/](arch/README.md) | Architecture diagrams: components and the interfaces between them, and where they are deployed |
| [class/](class/README.md) | Class diagrams of the backend |
| [sequence/](sequence/README.md) | Sequence diagrams for the use cases |

## Who does what

| Person | Task | Where |
|---|---|---|
| Nisanur | Component and module names (first), architecture diagram, sequence template, backend class diagram, 1 sequence diagram, review of all diagrams | arch/, class/, sequence/ |
| Zeynep | Class diagram of the entities and the data access layer | class/ |
| Nehir | 3 sequence diagrams (guest) | sequence/ |
| Azra | 3 sequence diagrams (staff and manager) | sequence/ |
| Abed | 2 sequence diagrams (triage, SLA alerts); test and quality tools for the non-functional section | sequence/, `REPORT.md` section 5 |
| Güney | Branch, deployment diagram, non-functional design decisions, images, report, pull request | arch/, `REPORT.md` |

Order: the component and module names come first. Every diagram uses exactly these names, so the architecture, class and sequence diagrams describe the same system.

## Rules for this folder

* **Format:** PlantUML source files (`.puml`). Images are generated from the sources before the pull request, so commit only the `.puml` file.
* **One file per diagram.** Each person edits only their own files, so pushes do not conflict.
* **Names:** components, modules and classes exactly as in [arch/components.md](arch/components.md); entities and fields exactly as in [../analysis/data/er-diagram.puml](../analysis/data/er-diagram.puml).
* **Consistency:** a sequence diagram follows the behavioral model of the same use case in [../analysis/behavior/](../analysis/behavior/README.md). It shows the same flow, split across components.
* **The code does not exist yet.** The diagrams describe the planned implementation with the stack of the charter (section 4). When the code is written it follows these names; when the code changes the design, the diagram is updated in the same pull request.
* **Branch:** `design_work`. Run `git pull --rebase` before every push.
* **Reviews:** submit a review as a pull request review on GitHub (comments on lines, then Approve or Request changes). A review that is not on GitHub is not on record.
