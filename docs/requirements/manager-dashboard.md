# Requirements: Manager Dashboard

Source: Project Charter, section 3, "Manager dashboard", "Priority and SLA tracking" and "Hotel managers".

## 1. Metric definitions

All time metrics are calculated from the status history ([backend-request-lifecycle.md](backend-request-lifecycle.md), US-LC-10). A request belongs to the day on which it was created, in the hotel's local time.

| Metric | Definition | Requests that count |
|---|---|---|
| First response time | Average time from creation to the first `ASSIGNED` record. | Requests that were claimed at least once. |
| Resolution time | Average time from creation to the `DONE` record. | Requests that reached `DONE`. |
| Category distribution | Number of requests per category. | All requests, including cancelled ones. |
| Peak hours | Number of requests per hour of the day (0 to 23) of their creation. | All requests, including cancelled ones. |
| Average satisfaction | Mean of the ratings, with the number of ratings. | Requests in state `RATED`. |
| SLA breach rate | Share of requests that exceeded the target time of their category. | Requests that reached `DONE` or are still open. |
| Staff performance | Per staff member: number of completed requests, average time from their claim to `DONE`, average rating. | Requests the staff member completed. |

Cancelled requests show demand, so they count in the distribution and in the peak hours. They never count in a time metric.

## 2. User stories

Each scenario maps to one functional test under `tests/`.

### US-DASH-01. See how fast the hotel responds

As a **manager**, I want to **see the average first response time and resolution time**, so that **I know whether guests wait too long**.

* **Scenario 1.1: averages match the history**  
  Given three completed requests with first response times of 2, 4 and 6 minutes and resolution times of 10, 20 and 30 minutes  
  When the manager opens the dashboard for that period  
  Then first response time is 4 minutes and resolution time is 20 minutes
* **Scenario 1.2: unfinished and cancelled requests do not distort the average**  
  Given the same three requests, one more that is still `CREATED` and one that was cancelled  
  When the manager opens the dashboard  
  Then both averages are unchanged

### US-DASH-02. See what guests ask for and when

As a **manager**, I want to **see requests by category and by hour of the day**, so that **I can plan shifts around real demand**.

* **Scenario 2.1: category distribution**  
  Given 5 housekeeping, 3 technical and 2 room service requests in the period  
  When the manager opens the dashboard  
  Then the distribution shows 5, 3 and 2, and the total is 10
* **Scenario 2.2: peak hours in hotel time**  
  Given a request created at 23:30 hotel time  
  When the manager opens the dashboard  
  Then the request is counted in hour 23 of that day, whatever the time zone of the server

### US-DASH-03. See how satisfied guests are

As a **manager**, I want to **see the average rating**, so that **I know whether fast also means good**.

* **Scenario 3.1: average and count**  
  Given ratings of 5, 4 and 3 in the period  
  When the manager opens the dashboard  
  Then average satisfaction is 4.0 from 3 ratings
* **Scenario 3.2: no ratings**  
  Given a period with no rated request  
  When the manager opens the dashboard  
  Then average satisfaction is shown as "no data", not as 0

### US-DASH-04. Compare staff workload and results

As a **manager**, I want to **see the numbers per staff member**, so that **I can balance the workload and recognise good work**.

* **Scenario 4.1: per staff member**  
  Given staff member A who completed 4 requests and staff member B who completed 1  
  When the manager opens the staff view for the period  
  Then each is listed with the number of completed requests, the average time from claim to `DONE` and the average rating
* **Scenario 4.2: a released request counts for the person who finished it**  
  Given a request claimed by A, released, then claimed and completed by B  
  When the manager opens the staff view  
  Then the request counts for B only

### US-DASH-05. See how often targets are missed

As a **manager**, I want to **see the share of requests that exceeded their target time**, so that **I can tell a bad day from a staffing problem**.

* **Scenario 5.1: breach rate**  
  Given 10 requests in the period, 2 of which exceeded the target time of their category  
  When the manager opens the dashboard  
  Then the SLA breach rate is 20 %, with the count 2 of 10

### US-DASH-06. Narrow the numbers down

As a **manager**, I want to **filter by date range, category and staff member**, so that **I can look into one problem at a time**.

* **Scenario 6.1: date range includes both ends**  
  Given requests created on 1, 2 and 3 October  
  When the manager selects 1 October to 2 October  
  Then the requests of 1 and 2 October are counted and the request of 3 October is not
* **Scenario 6.2: filters combine**  
  Given a date range, the technical category and staff member A selected together  
  When the dashboard is shown  
  Then every metric uses only requests that match all three
* **Scenario 6.3: nothing matches**  
  Given filters that match no request  
  When the dashboard is shown  
  Then counts are 0 and averages are shown as "no data"
* **Scenario 6.4: impossible range**  
  Given an end date before the start date  
  When the dashboard is requested  
  Then the API returns HTTP 400
* **Scenario 6.5: default view**  
  Given no filter  
  When the manager opens the dashboard  
  Then it shows the last 7 days, all categories and all staff

### US-DASH-07. Keep the dashboard for managers

As a **manager**, I want **the dashboard to be visible only to managers and admins**, so that **performance numbers of colleagues are not public among staff**.

* **Scenario 7.1: staff account**  
  Given a logged-in staff member  
  When they request any dashboard data  
  Then the API returns HTTP 403

## 3. Design decisions

**D-DASH-1. Averages, not medians, in this version.**
Reason: an average is easy to explain and to check by hand. Its weakness is that one very slow request pulls it up; the SLA breach rate shows those cases separately.

**D-DASH-2. "No data" is not zero.**
Reason: an average satisfaction of 0 reads as "guests hate us", and a response time of 0 as "instant". Neither is true when there is simply nothing to measure.

**D-DASH-3. All times are shown in the hotel's local time.**
Reason: peak hours are about shifts, and shifts follow the clock on the wall of the hotel, not the clock of the server.

**D-DASH-4. The dashboard answers within 2 seconds for a period that holds up to 10,000 requests.**
Reason: the charter gives no number. Ten thousand requests is about three months of a 200-room hotel at one request per two rooms per day. The value will be checked by the load tests.
