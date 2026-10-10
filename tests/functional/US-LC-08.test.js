'use strict';

/**
 * US-LC-08 — Rate a completed request (backend-request-lifecycle.md)
 *
 * Guest rates a DONE request 1–5 -> RATED. Out-of-range (0 or 6) -> 400, still
 * DONE. More than 24h after DONE -> 403, still DONE (D-6).
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken } = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

const R101_DONE = 'req-101-done';             // DONE < 24h ago
const R101_DONE_OLD = 'req-101-done-25h-ago';  // DONE > 24h ago

describe('US-LC-08 Rate a completed request', () => {
  test('Scenario 8.1: rate a DONE request 4 -> RATED, rating stored', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests/${R101_DONE}/rate`)
      .send({ rating: 4 });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RATED');
    expect(res.body.rating).toBe(4);
  });

  test.each([0, 6])('Scenario 8.2: rating %i is out of range -> 400, still DONE', async (value) => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests/${R101_DONE}/rate`)
      .send({ rating: value });

    expect(res.status).toBe(400);
  });

  test('Scenario 8.3: rating window passed (>24h after DONE) -> 403, still DONE (D-6)', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests/${R101_DONE_OLD}/rate`)
      .send({ rating: 5 });

    expect(res.status).toBe(403);
  });
});
