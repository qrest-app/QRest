# Backend Requirements: Authentication and Authorization

Source: Project Charter, section 3, "Authentication and role-based authorization"; section 4, Backend Stack (JWT access and refresh tokens, Argon2id, NestJS RolesGuard).

## 1. Who logs in

| Account type | Logs in? | Notes |
|---|---|---|
| Staff | Yes | Belongs to exactly one department: housekeeping, technical service or room service. |
| Manager | Yes | Sees all departments and the dashboard. |
| Admin | Yes | Manages rooms, staff accounts and categories. Can do everything a manager can. |
| Guest | No | Identified by the QR token of the room. See [backend-qr-access.md](backend-qr-access.md). |

### What each role may do

| Capability | Guest | Staff | Manager | Admin |
|---|---|---|---|---|
| Create, follow, cancel and rate requests of the own room | yes | | | |
| See the request queue of the own department | | yes | | |
| Claim, release, start and complete a request | | yes | | |
| See requests of all departments | | | yes | yes |
| Reassign or cancel any open request | | | yes | yes |
| See the dashboard and SLA alerts | | | yes | yes |
| Manage rooms, staff accounts and categories | | | | yes |
| Generate room QR codes | | | | yes |

## 2. Two status codes, two different meanings

* **HTTP 401** means "I do not know who you are": no token, an expired token, a wrong password.
* **HTTP 403** means "I know who you are, and you are not allowed to do this": a valid login with the wrong role or department.

The client reacts differently: on 401 it sends the user to the login page, on 403 it shows "no permission".

## 3. User stories

Each scenario maps to one functional test under `tests/`.

### US-AUTH-01. Log in

As a **staff member, manager or admin**, I want to **log in with my username and password**, so that **I can reach the pages of my role**.

* **Scenario 1.1: correct credentials**  
  Given an existing account  
  When the user logs in with the correct username and password  
  Then the API returns HTTP 200 with an access token and a refresh token, and the access token carries the role and the department of the user
* **Scenario 1.2: wrong credentials**  
  Given an existing account  
  When the user logs in with a wrong password, or with a username that does not exist  
  Then the API returns HTTP 401 with the same message in both cases

Scenario 1.2 uses one message for both cases on purpose. Different messages would tell an attacker which usernames exist.

### US-AUTH-02. Stay logged in

As a **staff member working a full shift**, I want **my session to continue without logging in again every few minutes**, so that **I do not miss requests while typing my password**.

* **Scenario 2.1: refresh**  
  Given a valid refresh token  
  When the client asks for a new access token  
  Then the API returns HTTP 200 with a new access token
* **Scenario 2.2: expired access token**  
  Given an access token older than its lifetime (D-AUTH-1)  
  When the client calls a protected endpoint with it  
  Then the API returns HTTP 401
* **Scenario 2.3: invalid refresh token**  
  Given a refresh token that is expired, malformed or already logged out  
  When the client asks for a new access token  
  Then the API returns HTTP 401

### US-AUTH-03. Log out

As a **staff member on a shared device**, I want to **log out**, so that **the next person cannot act in my name**.

* **Scenario 3.1: refresh token stops working**  
  Given a logged-in user  
  When the user logs out and the old refresh token is used again  
  Then the API returns HTTP 401

### US-AUTH-04. Access only what my role permits

As a **manager**, I want **each account to reach only the endpoints of its role**, so that **staff cannot see or change data that is not theirs**.

* **Scenario 4.1: no login**  
  Given no access token  
  When a client calls any staff, manager or admin endpoint  
  Then the API returns HTTP 401
* **Scenario 4.2: wrong role**  
  Given a logged-in housekeeping staff member  
  When they call an admin endpoint  
  Then the API returns HTTP 403
* **Scenario 4.3: role cannot be changed by the client**  
  Given an access token whose content was edited to say `admin`  
  When it is used on an admin endpoint  
  Then the API returns HTTP 401, because the signature no longer matches

Department restrictions on requests (a housekeeping account cannot claim a technical request) are covered in [backend-request-lifecycle.md](backend-request-lifecycle.md), US-LC-02.

### US-AUTH-05. Keep passwords safe

As a **hotel manager**, I want **passwords to be stored only as hashes**, so that **a database leak does not expose the passwords of my staff**.

* **Scenario 5.1: stored as a hash**  
  Given a newly created account  
  When its database record is read  
  Then the password field is an Argon2id hash and does not contain the plain password
* **Scenario 5.2: never returned**  
  Given any API response that contains a user  
  When the response is inspected  
  Then it has no password and no password hash field

## 4. Design decisions

**D-AUTH-1. Token lifetimes: access token 15 minutes, refresh token 7 days.**
Reason: the access token is sent with every call, so it is the one most likely to leak; a short life limits the damage. The refresh token is used rarely and keeps the user logged in. Both values are starting points and will be confirmed in the Software Design Report.

**D-AUTH-2. Logging out invalidates the refresh token on the server.**
Reason: a JWT stays valid until it expires, so deleting it on the client is not enough on a shared device.
Consequence: the server must remember which refresh tokens are still valid. The access token is not revoked and stays usable for at most 15 minutes.

**D-AUTH-3. There is no self-registration.**
Reason: the charter gives account management to the admin. An open sign-up page would let anyone create a staff account.

**D-AUTH-4. Accounts are identified by a username that the admin chooses, not by an email address.**
Reason: many operational staff have no work email, and the charter asks for an interface that works with minimal training.
