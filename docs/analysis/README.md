# Requirements Analysis

Artifacts of the Requirements Analysis phase. They are built on the requirement definitions in [`docs/requirements/`](../requirements/README.md).

| Folder | Content |
|---|---|
| [data/](data/README.md) | Domain model and entity-relationship diagram |
| [behavior/](behavior/README.md) | One behavioral model per use case |

## Rules for this folder

* **Format:** PlantUML source files (`.puml`). The images are generated from the sources before the pull request, so commit only the `.puml` file.
* **One file per model.** Each person edits only their own files, so pushes do not conflict.
* **Consistency:** a model must not contradict the requirement documents. Use the entity names of the data model and the state names of [backend-request-lifecycle.md](../requirements/backend-request-lifecycle.md).
* **Branch:** `analysis_work`. Run `git pull --rebase` before every push.
