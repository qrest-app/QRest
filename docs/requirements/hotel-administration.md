# Requirements: Hotel Administration

Source: Project Charter, section 3, "Hotel administration" and "System administrators".

## 1. What an admin manages

| Item | Fields | Notes |
|---|---|---|
| Room | Room number | Unique. |
| Staff account | Username, role, department, password | Role is staff, manager or admin. A department is required for the staff role only. |
| Category | Name in Turkish, name in English, department, target time in minutes | The department decides which staff queue receives the requests. The target time is the SLA. |

Nothing here is ever erased. "Removing" a room, an account or a category **deactivates** it (D-ADMIN-1).

## 2. User stories

Each scenario maps to one functional test under `tests/`.

### US-ADMIN-01. Manage rooms

As an **admin**, I want to **add and remove rooms**, so that **the system matches the hotel**.

* **Scenario 1.1: add a room**  
  Given no room 101  
  When the admin adds room 101  
  Then the room exists and a QR code can be generated for it
* **Scenario 1.2: room number already used**  
  Given an existing room 101  
  When the admin adds room 101 again  
  Then the API returns HTTP 409 and no second room is created
* **Scenario 1.3: remove a room**  
  Given room 101 with past requests  
  When the admin removes it  
  Then its QR token is no longer accepted ([backend-qr-access.md](backend-qr-access.md), scenario 1.4) and its past requests still count on the dashboard

### US-ADMIN-02. Manage staff accounts

As an **admin**, I want to **create, change and deactivate staff accounts**, so that **the right people have access and people who left do not**.

* **Scenario 2.1: create an account**  
  Given a new username  
  When the admin creates a staff account with the housekeeping department and a first password  
  Then that person can log in and sees the housekeeping queue
* **Scenario 2.2: username already used**  
  Given an existing username  
  When the admin creates another account with it  
  Then the API returns HTTP 409
* **Scenario 2.3: staff role without a department**  
  Given the staff role and no department  
  When the admin creates the account  
  Then the API returns HTTP 400
* **Scenario 2.4: deactivate an account**  
  Given a staff account that owns no open request  
  When the admin deactivates it  
  Then that person can no longer log in, and their completed requests still count on the dashboard
* **Scenario 2.5: account still owns open requests** (D-ADMIN-2)  
  Given a staff account that owns a request in `ASSIGNED` or `IN_PROGRESS`  
  When the admin deactivates it  
  Then the API returns HTTP 409 and names the open requests
* **Scenario 2.6: reset a password**  
  Given a staff member who forgot their password  
  When the admin sets a new one  
  Then the old password no longer works and the new one does
* **Scenario 2.7: the last admin**  
  Given exactly one active admin account  
  When that account is deactivated or changed to another role  
  Then the API returns HTTP 409

### US-ADMIN-03. Manage request categories

As an **admin**, I want to **define the categories guests can choose and their target times**, so that **the form and the SLA match how my hotel works**.

* **Scenario 3.1: add a category**  
  Given the admin enters a Turkish name, an English name, the technical department and a target of 30 minutes  
  When the category is saved  
  Then it appears in the guest form in both languages and its requests go to the technical queue
* **Scenario 3.2: invalid target time**  
  Given a target time of 0, a negative number or a value that is not a whole number  
  When the category is saved  
  Then the API returns HTTP 400
* **Scenario 3.3: remove a category**  
  Given a category with existing requests  
  When the admin removes it  
  Then it is no longer offered in the guest form, and existing requests keep it
* **Scenario 3.4: changing the target time** (D-ADMIN-3)  
  Given a request created while the target was 30 minutes  
  When the admin changes the target of that category to 60 minutes  
  Then the existing request is still measured against 30 minutes, and new requests against 60

### US-ADMIN-04. Print room QR codes

As an **admin**, I want to **download QR codes as PNG or PDF**, so that **I can print them and place them in the rooms without help from the developers**.

* **Scenario 4.1: PNG for one room**  
  Given room 101  
  When the admin downloads its QR code as PNG  
  Then the image decodes to the guest link of room 101, and opening that link resolves to room 101
* **Scenario 4.2: PDF for several rooms**  
  Given rooms 101, 102 and 103 selected  
  When the admin downloads the QR codes as PDF  
  Then the file has one page per room, and each page shows the QR code and the room number as readable text
* **Scenario 4.3: correct address for the environment** (D-ADMIN-4)  
  Given the production environment  
  When a QR code is generated  
  Then the link inside it starts with the production address of the guest interface

### US-ADMIN-05. Keep administration for admins

As a **hotel owner**, I want **only admins to change rooms, accounts and categories**, so that **nobody gives themselves more rights**.

* **Scenario 5.1: manager or staff account**  
  Given a logged-in manager or staff member  
  When they call any administration endpoint  
  Then the API returns HTTP 403

## 3. Design decisions

**D-ADMIN-1. Rooms, accounts and categories are deactivated, never erased.**
Reason: past requests point to them. Erasing a staff member would erase their work from the dashboard, and erasing a room would leave requests that belong to nowhere.

**D-ADMIN-2. An account that owns open requests cannot be deactivated.**
Reason: the requests would stay assigned to someone who can no longer log in, and no guest would be served. A manager reassigns or cancels them first. The response lists them so the admin knows what to hand over.

**D-ADMIN-3. A request keeps the target time it was created with.**
Reason: changing a target must not turn yesterday's on-time requests into breaches, or the other way round.

**D-ADMIN-4. The address inside a QR code comes from the configuration of the environment.**
Reason: staging and production have different addresses. Consequence to know before printing: if the production address ever changes, every printed QR code must be replaced.
