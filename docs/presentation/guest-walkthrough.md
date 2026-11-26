# P1 walkthrough: guest app and staff screens

**Presenters:** Nehir (guest app) and Azra (staff screens)

**Target:** deployed staging app, https://qrest-web-staging.onrender.com (staff sign-in at `/staff`)
**Status:** script prepared for both sides. Staff, manager and admin screens checked on staging on
2026-11-25; the joint rehearsal on staging is pending.

## Walkthrough

1. **Open a room QR link.** Scan or open the staging QR link for the demo room.
   Point out that the guest does not install an app or sign in. The QR token
   identifies the room. Show the room number returned by the resolve endpoint.
2. **Choose a language and make a request.** Switch between Turkish and English,
   choose a category, enter a short description and optionally attach a photo.
   Submit once and show the confirmation/status page. Explain that retries of
   the same unchanged form reuse its client request id. The screen does not
   expose a duplicate-submit demonstration after success; if evidence is needed,
   show the repeated identical API request and its 200 response using the
   approved test evidence or browser network tools.
3. **Show the staff handoff.** Azra opens the staff screen for the same department
   and shows the new request arriving. The guest stays on the status page while
   Nehir explains that the page listens to the room's server-sent event stream.
4. **Update and follow status.** Azra advances the request using the staff flow.
   Show the guest status changing live, without refreshing. Return to the guest's
   request list and open the request again.
5. **Finish with rating.** After Azra marks the request done, rate it from the
   guest page. Mention that the guest can cancel only before work starts and can
   rate only a completed request.

## Rehearsal checklist

- Güney has deployed staging and supplied its URL; confirm the guest web app and
  API use the same staging environment.
- Prepare one valid room QR link and one invalid token for the error-page fallback.
- Seed or prepare a demo room with active categories and a staff account in its
  department.
- Verify photo upload, guest SSE updates, cancellation and rating on staging.
- If staging is unavailable, the local mock stream can simulate status changes
  for a UI-only walkthrough; state clearly that this does not verify the API.
- Confirm the staging build has `VITE_API_URL` set to the API origin and
  `VITE_USE_MOCKS` disabled; confirm the API is served from a separate origin.
- Confirm the invalid-token resolve request's actual status and error code, and
  that the app displays the invalid-link page for it.
- Confirm SSE updates arrive without proxy buffering and that reconnecting
  refreshes the request details and timeline timestamps.
- Check that all guest locale keys exist in both English and Turkish.
- Rehearse the language switch and keyboard navigation; capture the four guest
  screens in Turkish and English if screenshots are needed for the presentation.
- Agree with Azra on the staff account, request category and exact handoff timing.
- Ask Güney/Nisanur whether room QR tokens are rotated between guest stays, and
  agree on the answer before the presentation.

Do not present the checklist items as verified until the staging rehearsal has
actually been completed.

## Staff, manager and admin screens (Azra)

**Accounts:** `hkA` (housekeeping staff, Turkish interface) and `mgr1` (manager, English
interface). The password comes from Güney privately and is typed only on the sign-in page.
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
- **Second window on the right (Azra):** a Chrome private window, `mgr1` live queue and dashboard,
  English. The dashboard range is set to 01.07.2026–30.09.2026 before the demo.
- Guest and staff stay in different browsers: both apps keep the language choice in the same
  `localStorage` key (`qrest.lang`), so switching the guest to English in the same browser turns a
  reloaded staff tab English too. No tab is reloaded during the demo.

### Timed flow (about 4.5 minutes, 30 seconds spare)

The guest steps follow the walkthrough above. The admin screen and the role check are not shown
live; each gets one sentence.

| # | Time | Who · screen | What happens | What is said | Story |
|---|---|---|---|---|---|
| 1 | 0:30 | Nehir · guest | The room link opens without an app or sign-in, in Turkish; the guest switches to English | No app, no account. Admins print the QR codes; the link is signed, so the room number cannot be changed | US-QR-01, US-I18N-01, US-ADMIN-04 |
| 2 | 0:40 | Nehir · guest | Request A: Housekeeping, "Could I get two extra towels?", send | The guest picks a category, writes in their own words and sees the request at once | US-FORM-01, US-LC-01 |
| 3 | 0:30 | Azra · `hkA` (TR) | The card arrives without a reload; the English text stays as written, the labels around it are Turkish | Staff see only their own department; the staff screens are bilingual too | US-RT-01, US-I18N-03 (3.1) |
| 4 | 0:50 | Azra · `hkA`, Nehir · guest | Claim, Start, Complete; the guest status turns "Assigned", then "Done" | The guest follows the request without calling reception; every change is recorded and the times come from that record | US-LC-02, US-LC-03, US-RT-04 |
| 5 | 0:20 | Nehir · guest | Five stars and a short comment | The rating reaches the manager | US-LC-08 |
| 6 | 1:00 | Nehir · guest (TR), Azra · `mgr1` live queue (EN) | Request B on purpose with Housekeeping: "Lavabonun altından su sızıyor". The manager sees "Suggested category differs" (technical service, High) and changes the category | The AI reads Turkish too; the AI suggests, a person decides | US-AI-01, US-AI-02, US-AI-03, US-I18N-03 |
| 7 | 0:40 | Azra · `mgr1` dashboard | Range 1 Jul–30 Sep 2026 (10,000 sample requests): first response, resolution time, satisfaction | The manager sees speed and satisfaction as data. Closing: each role sees only its own pages, and the API checks the role on every call | US-DASH-01, US-DASH-03, US-AUTH-04 |

If time runs short: step 7 shows one number (average resolution time), then step 5 is only said.
Steps 1 to 4 and 6 always stay.

### What to stress on the staff side

- **The card arrives (3):** without a reload, highlighted, and visible with the sound off
  (US-RT-01, US-A11Y-03). The "Live · connected" badge in the top bar shows the connection; after a
  drop the queue reloads itself (US-RT-03).
- **Two languages (3):** the screen is Turkish, the guest's English sentence is not translated, and
  the AI suggestion is shown in the screen's language (US-I18N-03 scenario 3.1, D-I18N-2).
- **The work (4):** Claim, Start, Complete. Each step is stored with its time; the dashboard times
  come from it. Release is possible only before work starts.
- **AI and a human decision (6):** the manager's screen is English and the guest's text is Turkish.
  The card shows "Suggested category differs"; the manager changes the category and the request
  moves to the right queue (US-AI-02, US-AI-03).
- **Dashboard (7):** three numbers are enough. "Average first response" is the time from creation
  to the first claim. With no data the tile says "No data yet", never 0 (D-DASH-2).
- Not in the demo: every admin page, every chart, WebSocket or token details (those belong to P3).

### Questions the staff side may get

- *Two staff members claim the same request at the same time?* The first one gets it; the second
  gets `INVALID_TRANSITION` (409) and the screen refreshes (US-LC-02 scenario 2.3).
- *Can staff act on another department's request?* No, the API answers 403 (`OTHER_DEPARTMENT`).
- *A category or staff account with open requests is removed?* It is refused with
  `HAS_OPEN_REQUESTS`; the admin sees which requests to reassign or cancel first (D-ADMIN-2).
- *The target time of a category changes?* Only new requests use it; existing requests keep the
  target they were created with.
- *The connection drops?* The top bar shows it, and the queue reloads when the connection is back.
- *Why are English category names lowercase?* The sample data has keys as English names
  (`housekeeping`, `technical`, `roomService`); an admin can rename them on the Categories page.

### Handoffs between Nehir and Azra

The person speaking clicks in their own window; the other waits. The request texts are ready to
paste.

| Step | Hand-off | Line that passes the turn | Clicks next |
|---|---|---|---|
| 2 → 3 | Nehir → Azra | Nehir: "Sent." Azra: "…and it is already in the staff queue." | Azra (`hkA`) |
| 4 | Azra ↔ Nehir | Azra: "I claim it." Nehir: "The guest sees Assigned." Azra: "Start, complete." Nehir: "…and Done." | Azra, then Nehir |
| 5 → 6 | Nehir → Azra | Nehir: "Now a Turkish guest, with the wrong category on purpose. Sent." Azra: "As the manager, I see…" | Azra (`mgr1`) |
| 7 → next part | Azra → next presenter | Azra's closing line on roles, then the next part of the presentation | — |

### Before the demo (staff side)

- [ ] `/health` opened ten minutes before; `hkA` (TR) and `mgr1` (EN) signed in, in two browser windows.
- [ ] Dashboard range set to 01.07.2026–30.09.2026.
- [ ] One full joint rehearsal with Nehir, timed (target 5 minutes).
