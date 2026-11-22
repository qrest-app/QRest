'use strict';

/**
 * US-FORM-01 — Choose a category (request-form.md)
 *
 * The form offers only active categories, named in the selected language.
 * Submitting with no category -> 400, no request created.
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

describe('US-FORM-01 Choose a category', () => {
  test('Scenario 1.1: only active categories are offered, with localized names', async () => {
    const res = await request(app).get('/categories?lang=en');

    expect(res.status).toBe(200);
    const cats = res.body.categories || [];
    // Three active categories (seed: 3 active + 1 deactivated).
    expect(cats.length).toBe(3);
    for (const c of cats) {
      expect(c.active).not.toBe(false);
      expect(typeof c.name).toBe('string');
      expect(c.name.length).toBeGreaterThan(0);
    }
  });

  test('Scenario 1.2: no category chosen -> 400, no request created', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ description: 'Something is wrong' }); // no category

    expect(res.status).toBe(400);
    expect(res.body.errors && res.body.errors.categoryId).toBeDefined();
  });
});
