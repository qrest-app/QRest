'use strict';

/**
 * Non-functional: RELIABILITY / CORRECTNESS-UNDER-CONCURRENCY (QA extra)
 *
 * Traced to:
 *   - double-submit idempotency ........ request-form.md US-FORM-04 s4.2
 *   - concurrent claim has one winner .. backend-request-lifecycle.md US-LC-02 s2.3
 *   - AI outage does not block creation  ai-triage.md US-AI-04 s4.3 (<5s)
 *
 * These describe how the system must behave under duplicate/ racing / degraded
 * conditions rather than a single happy path. FAIL-BY-DESIGN against the stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken, login, bearer, ACCOUNTS } = require('../support/helpers');
const { categoryId, createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('Reliability: no duplicate work under races', () => {
  test('a double-submitted form yields exactly one request', async () => {
    const token = makeValidToken(101);
    const payload = { categoryId: categoryId('housekeeping'), description: 'Towels', clientRequestId: 'dup-1' };
    const [a, b] = await Promise.all([
      request(app).post(`/g/${token}/requests`).send(payload),
      request(app).post(`/g/${token}/requests`).send(payload),
    ]);
    expect(a.body.id).toBeDefined();
    expect(a.body.id).toBe(b.body.id);
  });

  test('two concurrent claims leave exactly one owner (one 200, one 409)', async () => {
    const x = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const y = await login(app, ACCOUNTS.housekeepingB.username, ACCOUNTS.housekeepingB.password);
    const { id: reqId } = await createRequest({ category: 'housekeeping', status: 'CREATED' });

    const [r1, r2] = await Promise.all([
      request(app).post(`/requests/${reqId}/claim`).set('Authorization', bearer(x)),
      request(app).post(`/requests/${reqId}/claim`).set('Authorization', bearer(y)),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
  });
});

describe('Reliability: graceful degradation', () => {
  test('request creation stays under 5s even when the AI path is exercised', async () => {
    const token = makeValidToken(101);
    const start = Date.now();
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('technical'), description: 'tap leaking' });
    expect(res.status).toBe(201);
    expect(Date.now() - start).toBeLessThan(5000);
  });
});
