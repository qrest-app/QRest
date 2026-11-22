'use strict';

/**
 * US-FORM-04 — Submit and get a confirmation (request-form.md)
 *
 * A valid submit -> 201 with the request in CREATED. Double-tap before the
 * response -> exactly one request. Network failure (4.3) is a client concern
 * and is owned by a frontend test.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken } = require('../support/helpers');
const { categoryId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-FORM-04 Submit and get a confirmation', () => {
  test('Scenario 4.1: valid submit -> 201 with request in CREATED', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('housekeeping'), description: 'Two extra towels' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('CREATED');
    expect(res.body.id).toBeDefined(); // guest is taken to this request's live view
  });

  test('Scenario 4.2: double submit (idempotency) -> exactly one request created', async () => {
    const token = makeValidToken(101);
    const payload = { categoryId: categoryId('housekeeping'), description: 'Towels', clientRequestId: 'tap-123' };

    const [r1, r2] = await Promise.all([
      request(app).post(`/g/${token}/requests`).send(payload),
      request(app).post(`/g/${token}/requests`).send(payload),
    ]);

    // Both calls succeed at the HTTP level, but they must refer to ONE request.
    const ids = [r1.body.id, r2.body.id];
    expect(r1.status === 201 || r2.status === 201).toBe(true);
    expect(ids[0]).toBeDefined();
    expect(ids[0]).toBe(ids[1]);

    // And the room's list must contain that id exactly once.
    const list = await request(app).get(`/g/${token}/requests`);
    const occurrences = (list.body.requests || []).filter((r) => r.id === ids[0]).length;
    expect(occurrences).toBe(1);
  });

  // Scenario 4.3: on a network failure the guest keeps their input and can retry.
  // Pure client behaviour — owned by a frontend (Vitest/Playwright) test.
  test.todo('Scenario 4.3: network failure keeps entered fields and allows retry (frontend test)');
});
