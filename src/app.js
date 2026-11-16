'use strict';

/**
 * QRest backend: application factory used by the test suite.
 *
 * Before the skeleton (WBS 5.1) this file was an Express stub with an empty
 * HTTP 200 handler for every route. It now returns the real NestJS application
 * from apps/api, so the tests run against the code that is deployed. The export
 * contract is unchanged: `createApp()` returns an Express-compatible app that
 * `supertest(createApp())` can call, so no test file changes.
 *
 * What changed for a route that is not built yet: it answers HTTP 501 ("not
 * implemented") instead of an empty 200 (apps/api/src/common/not-implemented.ts).
 * A test still fails on it with a clear "expected 401, got 501".
 *
 * apps/api is TypeScript. The tests load its compiled output from apps/api/dist;
 * `npm test` / `pnpm test` builds it first (the "pretest" script of the root
 * package.json).
 */

const { createHttpApp } = require('../apps/api/dist/http-app');

function createApp() {
  return createHttpApp().server;
}

module.exports = { createApp };
