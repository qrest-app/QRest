# Backend Requirements: QR-Based Guest Access

Source: Project Charter, section 3, "QR-based guest access" and "Hotel administration"; Out-of-Scope, "Guest accounts, guest login and short-lived guest session tokens".

## 1. How the token works

The QR code of a room contains a link of the form `/g/:qrToken`. The token holds the room identifier and a signature. The signature is an HMAC: a value computed from the room identifier and a secret key that only the backend knows.

When a guest opens the link, the backend recomputes the signature and compares. Someone who changes the room identifier in the link cannot produce the matching signature without the secret key, so the token is rejected.

The token is the only credential a guest has. It is the room that is identified, not the person.

## 2. User stories

Each scenario maps to one functional test under `tests/`.

### US-QR-01. Open the guest interface by scanning

As a **guest**, I want to **scan the QR code in my room and start immediately**, so that **I can make a request without an account or an app**.

* **Scenario 1.1: valid token**  
  Given a QR token generated for room 101  
  When the guest interface asks the backend to resolve it  
  Then the API returns HTTP 200 with the room number 101
* **Scenario 1.2: room identifier changed**  
  Given a valid token for room 101  
  When the room identifier inside the token is changed to room 102 and the signature is left as it was  
  Then the API returns HTTP 401
* **Scenario 1.3: forged or malformed token**  
  Given a token signed with a different key, or a string that is not a token  
  When it is sent to the backend  
  Then the API returns HTTP 401
* **Scenario 1.4: room no longer exists**  
  Given a correctly signed token for a room that an admin has removed  
  When it is sent to the backend  
  Then the API returns HTTP 401

### US-QR-02. Act only for my own room

As a **guest**, I want **my requests to belong to my room automatically**, so that **nobody else can create or see requests in my name**.

* **Scenario 2.1: the room comes from the token**  
  Given a valid token for room 101  
  When the guest creates a request and the request body names room 102  
  Then the request is created for room 101
* **Scenario 2.2: only my room's requests are visible**  
  Given requests from room 101 and room 102  
  When a guest with the room 101 token lists requests  
  Then only the requests of room 101 are returned

* **Scenario 2.3: finished requests disappear after 24 hours** (D-QR-3)  
  Given a request of room 101 that reached `DONE`, `RATED` or `CANCELLED` more than 24 hours ago  
  When a guest with the room 101 token lists requests, or reads that request by its id  
  Then the list does not contain it, and reading it by id returns HTTP 403
* **Scenario 2.4: open requests stay visible**  
  Given a request of room 101 created more than 24 hours ago that is still in `CREATED`, `ASSIGNED` or `IN_PROGRESS`  
  When a guest with the room 101 token lists requests  
  Then the request is returned

Cancelling and rating a request of another room are covered in [backend-request-lifecycle.md](backend-request-lifecycle.md), scenarios 6.3 and 8.4.

### US-QR-03. Generate the QR token of a room

As an **admin**, I want to **generate the QR code of a room**, so that **I can print it and place it in the room**.

* **Scenario 3.1: generated token works**  
  Given a logged-in admin and an existing room 101  
  When the admin requests the QR token of room 101  
  Then the returned token resolves to room 101 (scenario 1.1)
* **Scenario 3.2: not an admin**  
  Given a logged-in staff member  
  When they request the QR token of a room  
  Then the API returns HTTP 403

Turning the token into a printable PNG or PDF is covered in [hotel-administration.md](hotel-administration.md), US-ADMIN-04.

### US-QR-04. Keep the signing key secret

As a **hotel manager**, I want **the signing key to stay on the server**, so that **nobody outside the hotel can create valid room tokens**.

* **Scenario 4.1: the key is never sent**  
  Given any API response and the guest interface bundle  
  When they are inspected  
  Then neither contains the signing key

## 3. Design decisions

**D-QR-1. An invalid token returns HTTP 401, a valid token used on another room's data returns HTTP 403.**
Reason: same rule as for staff accounts. 401 means the credential itself is not accepted; 403 means the credential is fine but does not cover this resource.

**D-QR-2. The backend takes the room only from the token, never from the request body.**
Reason: the signature protects the token, not the body. If the body could name the room, the signature would protect nothing.

**D-QR-3. A guest sees open requests of the room and requests finished in the last 24 hours. Older finished requests are hidden from guests.**
Reason: the token belongs to the room, not to the person, so the next guest of room 101 holds the same token as the previous guest. Without a limit they would read the previous guest's requests and comments. Open requests are never hidden, because a request that is still waiting must stay visible to whoever is in the room.
Consequence: every guest read needs the time at which the request was finished, which comes from the status history. Staff, managers and the dashboard are not affected and see all requests.

## 4. Known limitation

Room tokens do not expire. A guest who has checked out, or anyone with a photo of the QR code, can still create requests for that room. The charter accepts this as a trade-off for "no app, no login" and leaves short-lived session tokens for a production version. D-QR-3 limits what such a person can read, but not what they can create.
