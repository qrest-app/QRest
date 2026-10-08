'use strict';

/**
 * US-CICD-03 — Know whether the application is running (cicd-deployment.md)
 *
 * GET /health reports the status, the running version and the result of each
 * check, and nothing else (D-CICD-4).
 *
 * Scenario 3.2 needs a backend that has lost its database; it is recorded as
 * todo and owned by an integration test with a real datastore.
 *
 * FAIL-BY-DESIGN: the stub answers { status: 'ok' } with no version or checks.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-CICD-03 Know whether the application is running', () => {
  test('Scenario 3.1: healthy -> 200 with status, version and database check', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.version).toBe('string');
    expect(res.body.checks).toBeDefined();
    expect(res.body.checks.database).toBe('up');
  });

  test.todo('Scenario 3.2: database unreachable -> 503 with status "down" — integration test with a real datastore');

  test('Scenario 3.3: the response holds only status, version and checks (D-CICD-4)', async () => {
    const res = await request(app).get('/health');

    // Assert the full shape first; an almost empty stub body must not pass.
    expect(res.body.version).toBeDefined();
    expect(res.body.checks).toBeDefined();
    expect(Object.keys(res.body).sort()).toEqual(['checks', 'status', 'version']);
  });
});
