# Backend Requirements: Real-Time Updates

Source: Project Charter, section 3, "Real-time staff request queue", "Guest request flow", "Priority and SLA tracking"; section 4, Backend Stack (Socket.IO for staff, Server-Sent Events for guests).

## 1. Two channels

| Channel | Used by | Direction | Why this one |
|---|---|---|---|
| Socket.IO | Staff, managers, admins | Both ways | Staff screens stay open for hours and need grouping by department. |
| Server-Sent Events (SSE) | Guests | Server to browser only | A guest only listens for status changes. SSE is plain HTTP and needs no extra library in the guest page. |

Real-time events only announce a change. Every action (claim, complete, cancel) still goes through the REST API and its rules in [backend-request-lifecycle.md](backend-request-lifecycle.md).

## 2. User stories

Each scenario maps to one functional test under `tests/`. "Within 2 seconds" is the delivery target from D-RT-1.

### US-RT-01. See new requests without refreshing

As a **staff member**, I want **new requests of my department to appear on my screen by themselves**, so that **I can respond without refreshing the page**.

* **Scenario 1.1: own department**  
  Given a connected housekeeping staff member  
  When a guest creates a housekeeping request  
  Then that staff member receives a "request created" event within 2 seconds
* **Scenario 1.2: other department**  
  Given a connected technical staff member  
  When a guest creates a housekeeping request  
  Then that staff member receives no event for it
* **Scenario 1.3: manager sees everything**  
  Given a connected manager  
  When a guest creates a request in any department  
  Then the manager receives the event

### US-RT-02. See what my colleagues do

As a **staff member**, I want to **see when a colleague claims or finishes a request**, so that **two of us do not go to the same room**.

* **Scenario 2.1: status change is broadcast**  
  Given two connected housekeeping staff members and a `CREATED` housekeeping request  
  When one of them claims it  
  Then the other receives a "request updated" event with the new status and owner within 2 seconds

### US-RT-03. Catch up after losing the connection

As a **staff member with an unstable connection**, I want **requests I missed to arrive when I reconnect**, so that **no request is lost because my Wi-Fi dropped**.

* **Scenario 3.1: missed requests are delivered**  
  Given a staff member whose connection is lost  
  When two requests of their department are created and the staff member then reconnects  
  Then the staff member ends up with both requests in their queue
* **Scenario 3.2: no duplicates**  
  Given a staff member who reconnects  
  When requests they already had are delivered again  
  Then each request appears once, identified by its id

### US-RT-04. Follow my request live

As a **guest**, I want to **see the status of my request change as it happens**, so that **I know it was received and when someone is coming**.

* **Scenario 4.1: status change reaches the guest**  
  Given a guest with an open status stream for room 101  
  When a staff member claims a request of room 101  
  Then the guest stream receives the new status within 2 seconds
* **Scenario 4.2: other rooms stay private**  
  Given a guest with an open status stream for room 101  
  When a request of room 102 changes status  
  Then the room 101 stream receives nothing

### US-RT-05. Only identified clients may listen

As a **manager**, I want **live connections to require the same identification as the REST API**, so that **nobody can watch guest requests anonymously**.

* **Scenario 5.1: staff connection without login**  
  Given no access token, or an expired one  
  When a client opens a Socket.IO connection  
  Then the connection is refused
* **Scenario 5.2: guest stream without a valid token**  
  Given an invalid QR token  
  When a client opens the guest status stream  
  Then the API returns HTTP 401

### US-RT-06. Be alerted when a request is late

As a **manager**, I want to **receive an alert when a request passes the target time of its category**, so that **I can step in before the guest complains**.

* **Scenario 6.1: alert on breach**  
  Given a connected manager and an open request in a category with a 30-minute target  
  When the request becomes older than 30 minutes  
  Then the manager receives an "SLA breached" event within 60 seconds
* **Scenario 6.2: one alert per request**  
  Given a request that is already reported as breached  
  When more time passes  
  Then no second alert is sent for the same request

What "breached" means is defined in [backend-request-lifecycle.md](backend-request-lifecycle.md), US-LC-11.

## 3. Design decisions

**D-RT-1. Delivery target: 2 seconds from the status change to the event, with up to 50 connected staff clients.**
Reason: the charter says "real time" without a number, and a requirement without a number cannot be tested. Two seconds feels immediate to a person and is reachable on a single free-tier instance. The value will be checked by the load tests.

**D-RT-2. Managers and admins receive the events of all departments.**
Reason: they are responsible for the whole hotel and need the same live view that feeds the dashboard.

**D-RT-3. The SLA alert may arrive up to 60 seconds after the breach.**
Reason: a breach is a point in time, not an action by a user, so the backend has to check for it periodically. Checking every few seconds would cost more than it is worth for a 30-minute target.

**D-RT-4. Events carry no rule of their own.**
Reason: if a client could change a request through the socket, every rule in the lifecycle document would have to exist twice. One path for changes (REST), one path for announcements (events).
