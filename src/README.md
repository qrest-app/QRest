# Source (stubs)

This directory currently holds **stubs only**. The features are not implemented
yet; these files exist so the test suite in `../tests/` can import a real app
and fail against it (test-first development).

- `app.js` — Express app factory exposing every route the tests call. Each
  handler returns an empty HTTP 200. Replace the handlers (or mount the real
  NestJS HTTP adapter behind `createApp()`) to implement the backend. Keep the
  `createApp()` export so the tests need no change.
- `qr-token.js` — HMAC QR-token sign/verify. Stubs return `undefined`.
- `triage.js` — AI triage functions (suggest, rules fallback, assignee,
  model-answer parsing). Stubs return `undefined`.

See `../tests/README.md` for the full picture and the story→test mapping.
