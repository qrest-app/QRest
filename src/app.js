'use strict';

/**
 * QRest backend — STUB application factory.
 *
 * STATUS: NOT IMPLEMENTED. This file exists only so the test suite can import a
 * real HTTP app and run against it. Every route handler below is a stub that
 * returns nothing (`undefined`), which Express sends as an empty HTTP 200.
 *
 * WHY IT LOOKS LIKE THIS (read before the oral defense):
 *   - The charter mandates NestJS. No Nest app exists yet, so the tests cannot
 *     boot one. This Express factory stands in for it and exposes the SAME route
 *     surface the tests exercise.
 *   - The stubs deliberately do NOT implement any logic. The functional tests in
 *     tests/functional/ assert the behaviour each user story requires (specific
 *     status codes, bodies, state). Against these empty stubs those assertions
 *     FAIL — which is the assignment: "tests must run and FAIL (features are not
 *     built yet)".
 *   - A handler that returns `undefined` yields HTTP 200 + empty body. A test
 *     expecting 401/403/409/400/201 therefore fails with a clear
 *     "expected X, got 200" — an informative red, not a 404-not-found red.
 *
 * HOW THE REAL IMPLEMENTATION REPLACES THIS:
 *   Swap the body of createApp() for the real Nest app's HTTP adapter (or mount
 *   real routers). The export contract — a function returning an Express-compatible
 *   app usable by `supertest(createApp())` — stays the same, so NO test file needs
 *   to change. Tests flip from red to green as each feature lands.
 */

const express = require('express');

function notImplemented(_req, res) {
  // STUB: no behaviour implemented yet. We must still end the response, or the
  // request hangs forever (Express does not auto-respond). We end it with an
  // empty HTTP 200 and no body — the "empty" stub behaviour. Any functional test
  // that expects a real status (401/403/409/400/201) or a real body therefore
  // FAILS with a clear "expected X, got 200 / got undefined" — red by design.
  // When implementing for real, replace this handler with the correct logic.
  res.status(200).end();
  return undefined;
}

function createApp() {
  const app = express();
  app.use(express.json());

  // ---- Health -------------------------------------------------------------
  app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

  // ---- Auth (backend-auth.md) --------------------------------------------
  app.post('/auth/login', notImplemented);          // US-AUTH-01
  app.post('/auth/refresh', notImplemented);         // US-AUTH-02
  app.post('/auth/logout', notImplemented);          // US-AUTH-03

  // ---- QR guest access (backend-qr-access.md) -----------------------------
  app.get('/g/:qrToken/resolve', notImplemented);    // US-QR-01: resolve token -> room
  app.post('/g/:qrToken/requests', notImplemented);  // US-QR-02 / US-FORM: create request
  app.get('/g/:qrToken/requests', notImplemented);   // US-QR-02: list own-room requests
  app.get('/g/:qrToken/requests/:id', notImplemented); // US-QR-02: read one
  app.get('/g/:qrToken/stream', notImplemented);     // US-RT-04: SSE status stream

  // ---- Request lifecycle (backend-request-lifecycle.md) -------------------
  app.post('/requests/:id/claim', notImplemented);   // US-LC-02
  app.post('/requests/:id/release', notImplemented); // US-LC-04
  app.post('/requests/:id/start', notImplemented);   // US-LC-03
  app.post('/requests/:id/complete', notImplemented);// US-LC-03
  app.post('/requests/:id/reassign', notImplemented);// US-LC-05
  app.post('/requests/:id/cancel', notImplemented);  // US-LC-06 / US-LC-07
  app.post('/g/:qrToken/requests/:id/cancel', notImplemented); // US-LC-06 (guest)
  app.post('/g/:qrToken/requests/:id/rate', notImplemented);   // US-LC-08 (guest)
  app.post('/requests/:id/transition', notImplemented);        // US-LC-09 (generic)
  app.get('/requests/:id', notImplemented);          // US-LC-11: read (incl. SLA breach flag)
  app.get('/requests/:id/history', notImplemented);  // US-LC-10
  app.get('/staff/requests', notImplemented);        // staff queue
  app.patch('/requests/:id/category', notImplemented); // US-AI-02 manager re-category
  app.patch('/requests/:id/priority', notImplemented); // US-AI-02 priority change

  // ---- Dashboard (manager-dashboard.md) -----------------------------------
  app.get('/dashboard/metrics', notImplemented);     // US-DASH-01..03, 05, 06
  app.get('/dashboard/staff', notImplemented);       // US-DASH-04

  // ---- Admin (hotel-administration.md) ------------------------------------
  app.post('/admin/rooms', notImplemented);          // US-ADMIN-01
  app.delete('/admin/rooms/:number', notImplemented);// US-ADMIN-01
  app.post('/admin/rooms/:number/qr', notImplemented);// US-QR-03 / US-ADMIN-04
  app.get('/admin/rooms/:number/qr.png', notImplemented); // US-ADMIN-04
  app.post('/admin/rooms/qr.pdf', notImplemented);   // US-ADMIN-04
  app.post('/admin/staff', notImplemented);          // US-ADMIN-02
  app.patch('/admin/staff/:username', notImplemented);// US-ADMIN-02
  app.post('/admin/staff/:username/deactivate', notImplemented); // US-ADMIN-02
  app.post('/admin/staff/:username/password', notImplemented);   // US-ADMIN-02
  app.post('/admin/categories', notImplemented);     // US-ADMIN-03
  app.patch('/admin/categories/:id', notImplemented);// US-ADMIN-03
  app.delete('/admin/categories/:id', notImplemented);// US-ADMIN-03
  app.get('/categories', notImplemented);            // US-FORM-01 active categories

  // ---- AI triage (ai-triage.md) -------------------------------------------
  // Triage runs inside request creation; these endpoints expose it for testing.
  app.post('/triage/suggest', notImplemented);       // US-AI-01, 03, 04, 05
  app.get('/triage/eval', notImplemented);           // US-AI-06

  return app;
}

module.exports = { createApp, notImplemented };
