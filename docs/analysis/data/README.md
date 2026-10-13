# Data Models

| File | Content |
|---|---|
| `domain-model.puml` | Domain model: the concepts of the hotel request domain and their relations, without columns or keys |
| `er-diagram.puml` | Entity-relationship diagram: tables, columns, primary and foreign keys, cardinalities |

The two diagrams answer different questions. The domain model shows what exists in the problem (a guest, a room, a request). The ER diagram shows how it is stored.

The entity names defined here are used by every behavioral model in [`../behavior/`](../behavior/README.md).
