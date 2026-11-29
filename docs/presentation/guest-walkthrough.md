# P1 walkthrough: guest app and staff screens

**Presenters:** Nehir (guest app) and Azra (staff screens)

**Target:** deployed staging app, https://qrest-web-staging.onrender.com (staff sign-in at `/staff`)
**Status:** script prepared for both sides. Staff, manager and admin screens checked on staging on
2026-11-25; the joint rehearsal on staging is pending.

## Guest app (Nehir)

**Account:** none; the guest uses the room link Güney shares privately. It is opened directly in the
guest window; the QR code is shown only on paper, printed from the admin page. The link and the QR
image go into no file, slide or screenshot.
**Checked on staging:** pending; filled in after the joint rehearsal.

### Screen layout: the guest window

- **Left, narrow window (Nehir):** the guest app in Safari, or in Chrome's device view, on the same
  laptop as the staff windows, so the live status change is seen next to Azra's queue.
- The guest window stays in a different browser from the staff windows: both apps keep the language
  choice in the same `localStorage` key (`qrest.lang`), so switching the guest to English in the
  staff browser turns a reloaded staff tab English too.
- The room link is opened before the demo starts; no tab is reloaded during the demo.

### Steps (numbers as in the timed flow below)

1. **Open the room (0:30).** Open the room link in the left window. No app to install, no sign-in:
   the room comes from the signed link and cannot be changed by the guest (US-QR-01). The page opens
   in the browser's language; switch to English with one tap (US-I18N-01).
2. **Request A (0:40).** Choose Housekeeping, write "Could I get two extra towels?", send. The
   request appears at once with its status (US-FORM-01, US-LC-01). One sentence, not shown: sending
   the same unchanged form again does not create a second request.
3. **Wait (0:30).** Azra shows the card arriving in the staff queue. The guest window stays visible.
4. **Live status (0:50, with Azra).** While Azra claims, starts and completes the request, the
   guest status turns "Assigned", then "Done" without a reload (US-RT-04). Point at the
   "Live · updates automatically" line and wait for the change; this is the moment to show.
5. **Rating (0:20).** Five stars and a short comment. A guest can rate only a finished request and
   can cancel only before work starts (US-LC-08).
6. **Request B (start of 1:00).** Switch to Turkish. Choose Housekeeping on purpose and write
   "Lavabonun altından su sızıyor"; add a photo if upload works on staging (US-FORM-03). Send, say
   "the guest can pick the wrong category", and hand over to Azra.
7. **Wait (0:40).** Azra shows the dashboard and closes the demo.

The timed script and the handoffs are in the joint table in the staff section ("Joint timed flow").

### What to stress on the guest side

- Speak as the guest: "I am staying in this room and I have no towels."
- Three things: no app and no account; two languages; the status changes live on the guest's screen.
- Not in the demo: SSE, tokens or request ids (those belong to P3). Have both request texts ready
  to paste.

### Questions the guest side may get

- *Can a guest see another room's requests?* No. The room comes only from the QR link, and the API
  refuses a request of another room (`REQUEST_NOT_VISIBLE`, 403).
- *Do old requests stay on the guest's list?* A finished request leaves the list 24 hours later
  (D-QR-3).
- *The link is broken or the room was removed?* The invalid-link page opens (`QR_TOKEN_INVALID`,
  401); the guest scans again.
- *Sending fails because the connection drops?* Sending again with the same form does not create a
  second request.
- *How is a room's QR code rotated or replaced?* In this version a single room's code cannot be
  rotated, by design (charter, Out-of-Scope: tokens without expiry; `backend-qr-access.md` section 4).
  The token is the room number plus its HMAC-SHA256 signature with `QR_SECRET`: it is not stored and
  does not expire, so the guest needs no app and no login. Regenerating a room's code gives the same
  code. What protects the system instead:
  - A changed or forged link is refused with 401 (US-QR-01 1.2, 1.3).
  - A lost or photographed code shows only open requests and those finished in the last 24 hours
    (D-QR-3), so the next guest never sees the previous guest's requests or photos.
  - Still open: a former guest can still send requests for the room until the code is changed; the
    charter accepts this for "no app, no login".
  - An admin deactivates a room and its code is refused at once (US-QR-01 1.4).
  - In an emergency, changing `QR_SECRET` and redeploying the API invalidates every code at once;
    the admin prints new ones from the QR page as one PDF.
  - A production version would rotate per room by adding a version number to the token (for
    example `Room.qrVersion`), or would issue a short-lived guest session after the scan.

### Before the demo (guest side)

- [x] The room link from Güney opens the guest app on staging, against the staging API (no mocks).
- [x] A changed link shows the invalid-link page (tried once).
- [x] Photo upload, live status, cancel and rating work on staging.
- [x] The guest window is in a different browser from the staff windows, language switch tried.
- [x] Answer on QR rotation agreed with Güney and Nisanur.
- [x] One full joint rehearsal with Azra, timed (target 5 minutes): 4:37 on staging, 2026-11-28.

Do not present these items as verified until the staging rehearsal has been completed.

## Staff, manager and admin screens (Azra)

**Accounts:** `hkA` (housekeeping staff, Turkish interface) and `admin1` (admin, English
interface). The admin can do everything the manager can (live queue, reassign, change category,
cancel, dashboard), so the manager's work is shown from the admin window, and the admin's own
pages get a short look at the end. The password comes from Güney privately and is typed only on the sign-in page.
**Checked on staging (2026-11-25):** with `hkA`, `mgr1` and `admin1`: queue, live connection,
language switch, AI suggestion, dashboard with the July–September 2026 sample data, the QR page
(links start with the staging address) and the role check. Nothing behaved differently from the
local run, so no Bug issue was needed.

### Screen layout: one laptop on the projector

The guest and staff screens run side by side on the same laptop, so the live update is seen as it
happens.

- **Left, narrow window (Nehir):** the guest app in Safari, or in Chrome's device view, opened with
  the room link Güney shares privately. The QR code is shown only on paper, printed from the admin
  page; the link and the QR image go into no file, slide or screenshot.
- **Right, wide window (Azra):** Chrome, `hkA` staff queue, Turkish.
- **Second window on the right (Azra):** a Chrome private window, `admin1` live queue and dashboard,
  English. The dashboard range is set to 01.07.2026–30.09.2026 before the demo, then the window is
  left on the live queue.
- Guest and staff stay in different browsers: both apps keep the language choice in the same
  `localStorage` key (`qrest.lang`), so switching the guest to English in the same browser turns a
  reloaded staff tab English too. No tab is reloaded during the demo.

### Joint timed flow (about 4 minutes 40 seconds, 20 seconds spare)

This is the one timed script for both sides; the rehearsal runs from it. Steps 6 and 7 run in the
admin window and say once that the manager can do the same.

| # | Time | Who · screen | What happens | What is said | Story |
|---|---|---|---|---|---|
| 1 | 0:30 | Nehir · guest | The room link opens without an app or sign-in, in the browser's language (Turkish on the demo laptop); the guest switches to English | No app, no account. Admins print the QR codes; the link is signed, so the room number cannot be changed | US-QR-01, US-I18N-01, US-ADMIN-04 |
| 2 | 0:40 | Nehir · guest | Request A: Housekeeping, "Could I get two extra towels?", send | The guest picks a category, writes in their own words and sees the request at once | US-FORM-01, US-LC-01 |
| 3 | 0:30 | Azra · `hkA` (TR) | The card arrives without a reload; the English text stays as written, the labels around it are Turkish | Staff see only their own department; the staff screens are bilingual too | US-RT-01, US-I18N-03 (3.1) |
| 4 | 0:50 | Azra · `hkA`, Nehir · guest | Claim, Start, Complete; the guest status turns "Assigned", then "Done" | The guest follows the request without calling reception; every change is recorded and the times come from that record | US-LC-02, US-LC-03, US-RT-04 |
| 5 | 0:20 | Nehir · guest | Five stars and a short comment | The rating reaches the manager | US-LC-08 |
| 6 | 1:00 | Nehir · guest (TR), Azra · `admin1` live queue (EN) | Request B on purpose with Housekeeping: "Lavabonun altından su sızıyor". The card arrives with "Suggested category differs" (technical service, High); Azra presses Change category and saves technical service | "I'm logged in as the admin; everything I do here, the manager can do as well." The AI reads Turkish too; the AI suggests, a person decides | US-AI-01, US-AI-02, US-AI-03, US-I18N-03 |
| 7 | 0:50 | Azra · `admin1` dashboard, then the admin menu | Dashboard over 1 Jul–30 Sep 2026 (10,000 sample requests): average first response, resolution time, satisfaction. Then a short look at Rooms, Staff accounts, Categories and QR codes | "The manager sees speed and satisfaction as data, by category or staff member. On top of that, the admin sets up the hotel: rooms, staff accounts, categories with their target times, and the QR codes." Closing: each role sees only its own pages, and the API checks the role on every call | US-DASH-01, US-DASH-03, US-ADMIN-01 to 04, US-AUTH-04 |

If time runs short: the admin menu in step 7 is only said, then step 7 shows one number (average
resolution time), then step 5 is only said.
Steps 1 to 4 and 6 always stay.

### What to stress on the staff side

- **The card arrives (3):** without a reload, highlighted, and visible with the sound off
  (US-RT-01, US-A11Y-03). The "Live · connected" badge in the top bar shows the connection; after a
  drop the queue reloads itself (US-RT-03).
- **Two languages (3):** the screen is Turkish, the guest's English sentence is not translated, and
  the AI suggestion is shown in the screen's language (US-I18N-03 scenario 3.1, D-I18N-2).
- **The work (4):** Claim, Start, Complete. Each step is stored with its time; the dashboard times
  come from it. Release is possible only before work starts.
- **AI and a human decision (6):** the admin window is English and the guest's text is Turkish.
  Say once that the manager can do the same. The card shows "Suggested category differs"; the
  category is changed and the request moves to the right queue (US-AI-02, US-AI-03).
- **Dashboard (7):** three numbers are enough. "Average first response" is the time from creation
  to the first claim. With no data the tile says "No data yet", never 0 (D-DASH-2).
- Not in the demo: every chart, WebSocket or token details (those belong to P3).

### Questions the staff side may get

- *Two staff members claim the same request at the same time?* The first one gets it; the second
  gets `INVALID_TRANSITION` (409) and the screen refreshes (US-LC-02 scenario 2.3).
- *Can staff act on another department's request?* No, the API answers 403 (`OTHER_DEPARTMENT`).
- *A category or staff account with open requests is removed?* It is refused with
  `HAS_OPEN_REQUESTS`; the admin sees which requests to reassign or cancel first (D-ADMIN-2).
- *The target time of a category changes?* Only new requests use it; existing requests keep the
  target they were created with.
- *The connection drops?* The top bar shows it, and the queue reloads when the connection is back.

### Handoffs between Nehir and Azra

The person speaking clicks in their own window; the other waits. The request texts are ready to
paste.

| Step | Hand-off | Line that passes the turn | Clicks next |
|---|---|---|---|
| 2 → 3 | Nehir → Azra | Nehir: "Sent." Azra: "…and it is already in the staff queue." | Azra (`hkA`) |
| 4 | Azra ↔ Nehir | Azra: "I claim it." Nehir: "The guest sees Assigned." Azra: "Start, complete." Nehir: "…and Done." | Azra, then Nehir |
| 5 → 6 | Nehir → Azra | Nehir: "Now a Turkish guest, with the wrong category on purpose. Sent." Azra: "I'm logged in as the admin; the manager sees the same…" | Azra (`admin1`) |
| 7 → next part | Azra → next presenter | Azra's closing line on roles, then the next part of the presentation | — |

### Before the demo (staff side)

- [x] `/health` opened ten minutes before; `hkA` (TR) and `admin1` (EN) signed in, in two browser windows.
- [x] Dashboard range set to 01.07.2026–30.09.2026.
- [x] One full joint rehearsal with Nehir, timed (target 5 minutes): 4:37 on staging, 2026-11-28.
