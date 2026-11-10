# Backend Requirements: Request Lifecycle

Source: Project Charter, section 3, "Request lifecycle management", "Real-time staff request queue", "Guest rating", "Priority and SLA tracking".

## 1. States

| State | Meaning | Terminal? |
|---|---|---|
| `CREATED` | Guest submitted the request. No staff member owns it yet. | No |
| `ASSIGNED` | One staff member owns the request but has not started work. | No |
| `IN_PROGRESS` | The owner is working on the request. | No |
| `DONE` | The owner finished the work. Waiting for an optional guest rating. | No |
| `RATED` | The guest rated the completed request. | Yes |
| `CANCELLED` | The request was withdrawn before completion. | Yes |

A terminal state has no outgoing transitions. `DONE` is not terminal only because of `DONE -> RATED`; a request the guest never rates stays in `DONE` forever, and that is a valid end.

## 2. Transition diagram

```mermaid
stateDiagram-v2
    [*] --> CREATED: guest submits
    CREATED --> ASSIGNED: staff claims / manager assigns
    ASSIGNED --> CREATED: owner releases
    ASSIGNED --> IN_PROGRESS: owner starts
    IN_PROGRESS --> DONE: owner completes
    DONE --> RATED: guest rates
    CREATED --> CANCELLED: guest or manager
    ASSIGNED --> CANCELLED: guest or manager
    IN_PROGRESS --> CANCELLED: manager only
    RATED --> [*]
    CANCELLED --> [*]
```

## 3. Transition table

Rows are the current state, columns are the target state. An empty cell means the transition is forbidden.

| From \ To | `CREATED` | `ASSIGNED` | `IN_PROGRESS` | `DONE` | `RATED` | `CANCELLED` |
|---|---|---|---|---|---|---|
| `CREATED` | | staff (same department), manager | | | | guest, manager |
| `ASSIGNED` | owner (D-1) | | owner | | | guest, manager |
| `IN_PROGRESS` | | | | owner | | manager (D-2) |
| `DONE` | | | | | guest | |
| `RATED` | | | | | | |
| `CANCELLED` | | | | | | |

"Owner" is the staff member the request is currently assigned to. "Guest" is any holder of the valid QR token of the room that created the request. "Manager" includes the admin role.

Why each forbidden group is forbidden:

* **No skipping forward** (`CREATED -> IN_PROGRESS`, `CREATED -> DONE`, `ASSIGNED -> DONE`). First response time is measured at `ASSIGNED` and resolution time at `DONE`. If a request could skip `ASSIGNED`, it would have no first response time and the dashboard averages would silently exclude it.
* **No going back from `DONE`.** The charter states this explicitly. Reopening would also make resolution time ambiguous (first `DONE` or last `DONE`?). A guest who is not satisfied creates a new request.
* **No `DONE -> CANCELLED`.** Completed work cannot be withdrawn; it would remove finished work from staff performance metrics.
* **Nothing leaves `RATED` or `CANCELLED`.** History that can change after the fact cannot be trusted for metrics.

## 4. User stories

Each story has acceptance scenarios in Given / When / Then form. Each scenario maps to one functional test under `tests/`. Forbidden transitions are not repeated in every story; scenario 9.1 covers all of them with one parameterized test.

Two status codes are used for a rejected status change, and the difference matters:

* **HTTP 409** when the transition itself is not in the table in section 3. The caller may be allowed to act on the request, but the request is not in a state that permits it. The client should refetch the request.
* **HTTP 403** when the transition is in the table but the caller is not one of the actors in that cell, or the request belongs to another room or department.

### US-LC-01. Create a request

As a **guest**, I want to **submit a request from my room**, so that **the hotel staff know what I need**.

* **Scenario 1.1: new request starts unassigned**  
  Given a valid QR token for room 101  
  When the guest submits a request  
  Then the request is stored with status `CREATED` and no assignee
* **Scenario 1.2: the AI result does not assign the request** (D-3)  
  Given the AI returns a category, a priority and a suggested assignee  
  When the request is created  
  Then the suggestion is stored on the request, the status is `CREATED` and the request has no assignee

### US-LC-02. Claim a request

As a **staff member**, I want to **claim a request of my department**, so that **the guest and my colleagues know I am handling it**.

* **Scenario 2.1: claim succeeds**  
  Given a `CREATED` request in the housekeeping category  
  When a housekeeping staff member claims it  
  Then the status is `ASSIGNED` and that staff member is the owner
* **Scenario 2.2: other department is rejected**  
  Given a `CREATED` request in the technical category  
  When a housekeeping staff member claims it  
  Then the API returns HTTP 403 and the request is unchanged
* **Scenario 2.3: two staff members claim at the same time**  
  Given a `CREATED` request  
  When two staff members of the same department claim it concurrently  
  Then one call returns HTTP 200, the other returns HTTP 409, and the request has exactly one owner

### US-LC-03. Start and complete work

As the **owner of a request**, I want to **mark it as started and then as done**, so that **the guest sees progress and the request leaves my queue**.

* **Scenario 3.1: start**  
  Given an `ASSIGNED` request  
  When the owner starts it  
  Then the status is `IN_PROGRESS`
* **Scenario 3.2: complete**  
  Given an `IN_PROGRESS` request  
  When the owner completes it  
  Then the status is `DONE`
* **Scenario 3.3: not the owner**  
  Given an `ASSIGNED` request owned by staff member A  
  When staff member B starts it  
  Then the API returns HTTP 403 and the status is still `ASSIGNED`

### US-LC-04. Release a request

As the **owner of a request**, I want to **release it before I start**, so that **a colleague can take it when I claimed it by mistake or my shift ends**. (D-1)

* **Scenario 4.1: release**  
  Given an `ASSIGNED` request  
  When the owner releases it  
  Then the status is `CREATED`, the request has no assignee and it can be claimed again

### US-LC-05. Reassign a request

As a **manager**, I want to **move a claimed request to another staff member**, so that **work is not blocked when someone is unavailable**. (D-5)

* **Scenario 5.1: reassign**  
  Given an `ASSIGNED` request owned by staff member A  
  When a manager reassigns it to staff member B of the same department  
  Then the status is still `ASSIGNED`, the owner is B, and one history record stores the previous and the new owner

### US-LC-06. Cancel a request as a guest

As a **guest**, I want to **cancel a request I no longer need**, so that **staff do not come to my room for nothing**.

* **Scenario 6.1: cancel before work starts**  
  Given a request from room 101 in state `CREATED` or `ASSIGNED`  
  When a guest with the room 101 token cancels it  
  Then the status is `CANCELLED`
* **Scenario 6.2: work already started** (D-2)  
  Given a request in state `IN_PROGRESS`  
  When the guest cancels it  
  Then the API returns HTTP 403 and the status is still `IN_PROGRESS`
* **Scenario 6.3: another room**  
  Given a request from room 102  
  When a guest with the room 101 token cancels it  
  Then the API returns HTTP 403

### US-LC-07. Cancel a request as a manager

As a **manager**, I want to **cancel any request that is not finished**, so that **duplicate or mistaken requests do not stay in the staff queue**.

* **Scenario 7.1: cancel an active request**  
  Given a request in state `CREATED`, `ASSIGNED` or `IN_PROGRESS`  
  When a manager cancels it  
  Then the status is `CANCELLED`

### US-LC-08. Rate a completed request

As a **guest**, I want to **rate a completed request from 1 to 5 with an optional comment**, so that **the hotel knows how satisfied I am**.

* **Scenario 8.1: rate**  
  Given a `DONE` request from room 101  
  When a guest with the room 101 token submits a rating of 4  
  Then the status is `RATED` and the rating is stored
* **Scenario 8.2: value out of range**  
  Given a `DONE` request  
  When the guest submits a rating of 0 or 6  
  Then the API returns HTTP 400 and the status is still `DONE`
* **Scenario 8.3: rating window has passed** (D-6)  
  Given a request that reached `DONE` more than 24 hours ago  
  When a guest with the token of that room submits a rating  
  Then the API returns HTTP 403 and the status is still `DONE`
* **Scenario 8.4: another room** (D-QR-1)  
  Given a `DONE` request from room 102  
  When a guest with the room 101 token submits a rating  
  Then the API returns HTTP 403, no rating is stored and the status is still `DONE`

### US-LC-09. Reject invalid status changes

As a **manager**, I want **the system to reject every status change that is not in the transition table**, so that **I can trust the request data and the metrics built on it**.

* **Scenario 9.1: every forbidden transition**  
  Given a request in state X  
  When any actor requests a change to state Y, and the cell (X, Y) in section 3 is empty  
  Then the API returns HTTP 409 and the status is still X  
  *(This is one parameterized test that runs once per empty cell.)*

### US-LC-10. Keep a history of every status change

As a **manager**, I want **every status change to be recorded with who did it and when**, so that **response and resolution times can be measured and audited**.

* **Scenario 10.1: one record per change**  
  Given a request that goes from `CREATED` to `ASSIGNED`, `IN_PROGRESS`, `DONE` and `RATED`  
  When the history of the request is read  
  Then it has exactly four records after creation, in chronological order, each with previous state, new state, actor type, actor id when the actor is logged in, and a server-side timestamp
* **Scenario 10.2: time metrics come from history**  
  Given a request that was claimed, released and claimed again before it was completed  
  When its metrics are calculated  
  Then first response time is measured to the first `ASSIGNED` record and resolution time to the `DONE` record

### US-LC-11. See requests that exceed their SLA

As a **manager**, I want to **see which open requests are past the target time of their category**, so that **I can step in before the guest complains**. (D-4)

* **Scenario 11.1: breach on an open request**  
  Given a category with a 30-minute target and a request created 31 minutes ago in state `CREATED`, `ASSIGNED` or `IN_PROGRESS`  
  When the request is read  
  Then it is reported as breached and its status is unchanged

## 5. Design decisions

The charter leaves these points open. Each decision below is reflected in the table and the user stories above.

**D-1. The owner can release a request (`ASSIGNED -> CREATED`), only before work starts.**
Reason: without it, a request claimed by mistake or at the end of a shift is stuck until a manager steps in.
Consequence: a request can have more than one `ASSIGNED` record, so first response time uses the first `ASSIGNED` record (scenario 10.2). See US-LC-04.

**D-2. Only a manager can cancel an `IN_PROGRESS` request.**
Reason: once a staff member is on the way, a guest cancel would leave them working on a request that no longer exists on their screen.
Rejected alternative: allow the guest as well and notify the owner in real time. It adds a real-time edge case for little benefit.

**D-3. The AI suggests; it never assigns.**
Reason: the charter says "suggests". A wrong automatic assignment would hide the request from the staff who should see it. See US-LC-01, scenario 1.2.
Consequence: no `system` actor triggers `CREATED -> ASSIGNED`.

**D-4. An SLA breach is not a state.**
Reason: a breach can happen in `CREATED`, `ASSIGNED` or `IN_PROGRESS`. Modelling it as a state would need three extra states and would mix two independent questions: "where is the request in its lifecycle" and "is it late". See US-LC-11.

**D-5. A manager can reassign a request without changing its state.**
Reason: reassignment changes the owner, not the lifecycle position, so it is not a row in the transition table. It still gets a history record so that staff performance metrics stay correct. See US-LC-05.

**D-6. A request can be rated for 24 hours after it reaches `DONE`.**
Reason: room-based QR tokens do not expire (charter, Out-of-Scope), so without a limit a later guest of the same room could rate a request of the previous guest. The window is the same one after which finished requests are hidden from guests ([backend-qr-access.md](backend-qr-access.md), D-QR-3), so a guest can rate exactly the requests they can see.
Consequence: a request that is never rated stays in `DONE`. The state machine is unchanged.
