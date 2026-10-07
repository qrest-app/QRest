# Requirements: AI-Assisted Request Triage

Source: Project Charter, section 3, "AI-assisted request triage"; section 4, AI Stack.

## 1. What the AI produces

For every new request the triage step reads the guest's description and produces a **suggestion** with three parts:

| Part | Possible values | Used for |
|---|---|---|
| Category | One of the active categories | Shown next to the category the guest chose. |
| Priority | `LOW`, `NORMAL`, `HIGH` | Becomes the first priority of the request and orders the staff queue. |
| Assignee | One staff member, or none | Shown to staff and managers as a hint. |

Each suggestion also records its **source**: `LLM`, `RULES` (the keyword fallback) or `NONE`.

The triage step never claims, assigns or changes the state of a request ([backend-request-lifecycle.md](backend-request-lifecycle.md), D-3).

## 2. User stories

Each scenario maps to one functional test under `tests/`.

### US-AI-01. Suggest a category and a priority

As a **staff member**, I want **each new request to arrive with a suggested category and priority**, so that **urgent problems stand out in my queue**.

* **Scenario 1.1: urgent request in English**  
  Given the description "The bathroom is flooding"  
  When the request is created  
  Then the suggestion has the technical category and priority `HIGH`
* **Scenario 1.2: the same request in Turkish**  
  Given the description "Banyoyu su bastı"  
  When the request is created  
  Then the suggestion has the technical category and priority `HIGH`
* **Scenario 1.3: routine request**  
  Given the description "Could I have two extra towels"  
  When the request is created  
  Then the suggestion has the housekeeping category and a priority of `LOW` or `NORMAL`
* **Scenario 1.4: the model answers with something unusable**  
  Given a model answer that is not valid JSON, or names a category or priority that does not exist  
  When the answer is processed  
  Then it is discarded and the fallback of US-AI-04 is used

### US-AI-02. Use the suggestion without losing control

As a **manager**, I want **the AI to inform decisions, not to make them**, so that **a wrong guess cannot hide a request from the team that should see it**.

* **Scenario 2.1: priority is applied**  
  Given a suggestion with priority `HIGH`  
  When the request is created  
  Then the priority of the request is `HIGH` and it is listed above `NORMAL` and `LOW` requests in the staff queue
* **Scenario 2.2: category is only suggested**  
  Given a guest who chose housekeeping and a suggestion that says technical  
  When the request is created  
  Then the request is in the housekeeping category, appears in the housekeeping queue, and is marked for the manager as "suggested category differs"
* **Scenario 2.3: manager corrects the category**  
  Given such a request in state `CREATED`  
  When a manager changes its category to technical  
  Then it leaves the housekeeping queue, appears in the technical queue, and a history record stores the change
* **Scenario 2.4: staff can change the priority**  
  Given a request with priority `HIGH`  
  When a staff member of that department or a manager sets it to `NORMAL`  
  Then the priority is `NORMAL`

### US-AI-03. Suggest who should take the request

As a **manager**, I want **a suggestion for who should handle each request**, so that **work is spread evenly**.

* **Scenario 3.1: least busy staff member**  
  Given a housekeeping request, staff member A with three open requests and staff member B with one  
  When the suggestion is produced  
  Then the suggested assignee is B
* **Scenario 3.2: only the right department**  
  Given a housekeeping request and a technical staff member with no open requests  
  When the suggestion is produced  
  Then the technical staff member is not suggested
* **Scenario 3.3: nobody available**  
  Given a department with no active staff account  
  When the suggestion is produced  
  Then the suggested assignee is empty and the request is still created

"Open requests" means requests the staff member owns in state `ASSIGNED` or `IN_PROGRESS`.

### US-AI-04. Keep working when the model does not

As a **guest**, I want **my request to go through even when the AI service is down**, so that **a technical problem at the hotel's supplier is not my problem**.

* **Scenario 4.1: fallback to keyword rules**  
  Given the model is unreachable, over its quota, or slower than 3 seconds  
  When a request with the description "the tap is leaking" is created  
  Then the request is created, the suggestion comes from the keyword rules and its source is `RULES`
* **Scenario 4.2: no rule matches either**  
  Given the model is unreachable and a description that matches no keyword  
  When the request is created  
  Then the request is created with priority `NORMAL`, no suggested category and source `NONE`
* **Scenario 4.3: the guest does not wait for the AI**  
  Given any state of the model  
  When the guest submits a valid request  
  Then the confirmation arrives within 5 seconds

### US-AI-05. Protect guest data

As a **hotel manager**, I want **only the minimum to be sent to the AI provider**, so that **guest data does not leave the hotel without need**.

* **Scenario 5.1: only the description is sent**  
  Given a request with a room number, a photo and a description  
  When the model is called  
  Then the call contains the description and the list of category names, and no room number, no photo and no guest or staff identifier

### US-AI-06. Know how good the suggestions are

As a **manager**, I want to **know how often the AI is right**, so that **I know how much to rely on it**.

* **Scenario 6.1: evaluation run**  
  Given a labeled set of at least 100 sample requests, half in Turkish and half in English  
  When the evaluation is run  
  Then it reports category accuracy and priority accuracy, separately for each language
* **Scenario 6.2: minimum quality**  
  Given the evaluation results  
  When they are compared with the targets of D-AI-4  
  Then category accuracy is at least 85 % and at least 90 % of the requests labeled `HIGH` are suggested as `HIGH`

## 3. Design decisions

**D-AI-1. Three priority levels: `LOW`, `NORMAL`, `HIGH`.**
Reason: staff need to tell "now" from "today". More levels invite arguments about the difference between two neighbours.

**D-AI-2. The suggested priority is applied; the suggested category and assignee are not.**
Reason: a wrong priority only changes the order of a list that the right team still sees. A wrong category or assignee would move the request away from the people who should see it.

**D-AI-3. The model gets 3 seconds, then the keyword rules take over.**
Reason: the guest is waiting for a confirmation. A slow answer is treated like no answer.

**D-AI-4. Targets: 85 % category accuracy, 90 % of urgent requests recognised.**
Reason: missing an urgent request costs more than marking a routine one as urgent, so the second target is stricter. Both numbers are starting points and will be checked against the evaluation set.

**D-AI-5. A manager can change the category of a request only while it is in `CREATED`.**
Reason: after a claim the request has an owner from the old department. Moving it then would need a release first, which the owner or a reassignment already covers.
