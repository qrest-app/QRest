'use strict';

/**
 * US-LC-01 — Create a request (backend-request-lifecycle.md)
 *
 * A new request starts in CREATED with no assignee. The AI suggestion is stored
 * but never assigns the request (D-3).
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

describe('US-LC-01 Create a request', () => {
  test('Scenario 1.1: new request is stored as CREATED with no assignee', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('housekeeping'), description: 'Extra towels' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('CREATED');
    expect(res.body.assignee == null).toBe(true);
  });

  test('Scenario 1.2: AI suggestion is stored, status stays CREATED, no assignee (D-3)', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('housekeeping'), description: 'The bathroom is flooding' });

    expect(res.status).toBe(201);
    // Suggestion present...
    expect(res.body.suggestion).toBeDefined();
    expect(res.body.suggestion).toHaveProperty('category');
    expect(res.body.suggestion).toHaveProperty('priority');
    // ...but it must not assign the request.
    expect(res.body.status).toBe('CREATED');
    expect(res.body.assignee == null).toBe(true);
  });
});
