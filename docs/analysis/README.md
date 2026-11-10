# Requirements Analysis

Artifacts of the Requirements Analysis phase. They are built on the requirement definitions in [`docs/requirements/`](../requirements/README.md).

| Folder | Content |
|---|---|
| [data/](data/README.md) | Domain model and entity-relationship diagram |
| [behavior/](behavior/README.md) | One behavioral model per use case |

## Who does what

| Person | Task | Where |
|---|---|---|
| Zeynep | Domain model and ER diagram | [data/](data/README.md) |
| Nisanur | Template, request lifecycle model, final approval of all models | [behavior/](behavior/README.md) |
| Nehir | 6 guest use case models | [behavior/](behavior/README.md) |
| Azra | 14 staff, management and administration use case models | [behavior/](behavior/README.md) |
| Abed | Triage model; consistency check of the models against the requirements | [behavior/](behavior/README.md), `consistency.md` |
| Güney | Branch, images, report, pull request | `REPORT.md` |

Order: the entity names (Zeynep) and the template (Nisanur) come first. The models are drawn after both are pushed.

## Rules for this folder

* **Format:** PlantUML source files (`.puml`). The images are generated from the sources before the pull request, so commit only the `.puml` file.
* **One file per model.** Each person edits only their own files, so pushes do not conflict.
* **Consistency:** a model must not contradict the requirement documents. Use the entity names of the data model and the state names of [backend-request-lifecycle.md](../requirements/backend-request-lifecycle.md).
* **Branch:** `analysis_work`. Run `git pull --rebase` before every push.
* **Reviews:** submit a review as a pull request review on GitHub (comments on lines, then Approve or Request changes). A review that is not on GitHub is not on record.
