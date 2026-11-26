# Guest app walkthrough (P1)

**Presenters:** Nehir (guest app) and Azra (staff screens)

**Target:** deployed staging app, after Güney shares the staging URL
**Status:** script prepared; live rehearsal and screenshots are pending.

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
