'use strict';

/**
 * US-FORM-02 — Describe what I need (request-form.md)
 *
 * The description is stored exactly as written. Empty, whitespace-only, or
 * longer than 500 characters -> 400, no request created.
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

describe('US-FORM-02 Describe what I need', () => {
  test('Scenario 2.1: description is kept exactly as written', async () => {
    const token = makeValidToken(101);
    const description = 'The bathroom tap is leaking';
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('technical'), description });

    expect(res.status).toBe(201);
    expect(res.body.description).toBe(description);
  });

  test.each([
    ['empty', ''],
    ['only spaces', '     '],
    ['over 500 chars', 'x'.repeat(501)],
  ])('Scenario 2.2: %s description -> 400, no request created', async (_label, description) => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('technical'), description });

    expect(res.status).toBe(400);
    expect(res.body.errors && res.body.errors.description).toBeDefined();
  });
});
