# Source (stubs)

This directory currently holds **stubs only**. The features are not implemented
yet; these files exist so the test suite in `../tests/` can import a real app
and fail against it (test-first development).

- `app.js` — `createApp()` for the tests. Since the skeleton (WBS 5.1) it returns
  the NestJS application from `apps/api` (built to `apps/api/dist` by the
  `pretest` script). A route that is not built yet answers HTTP 501. Keep the
  `createApp()` export so the tests need no change.
- `qr-token.js` — HMAC QR-token sign/verify. Stubs return `undefined`.
- `triage.js` — AI triage functions (suggest, rules fallback, assignee,
  model-answer parsing). Stubs return `undefined`.

See `../tests/README.md` for the full picture and the story→test mapping.
