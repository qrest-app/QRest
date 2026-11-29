'use strict';

/**
 * US-AI-04 — Keep working when the model does not (ai-triage.md)
 *
 * Model down/over quota/slower than 3s -> keyword rules, source RULES. No rule
 * matches -> priority NORMAL, no category, source NONE. The guest's confirmation
 * arrives within 5 seconds regardless of model state.
 *
 * Rules path is unit-tested against classifyByRules. The 5s confirmation bound
 * is asserted against the create endpoint.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const triage = require('../../src/triage');
const { makeValidToken } = require('../support/helpers');
const { categoryId } = require('../support/fixtures');

const CATEGORIES = ['housekeeping', 'technical', 'roomService'];

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-AI-04 Keep working when the model does not', () => {
  test('Scenario 4.1: fallback classifies "the tap is leaking" with source RULES', () => {
    const r = triage.classifyByRules('the tap is leaking', CATEGORIES);
    expect(r).toBeDefined();
    expect(r.source).toBe('RULES');
    expect(r.category).toBe('technical');
  });

  test('Scenario 4.2: no rule matches -> NORMAL, no category, source NONE', () => {
    const r = triage.classifyByRules('xyzzy plugh frobozz', CATEGORIES);
    expect(r).toBeDefined();
    expect(r.source).toBe('NONE');
    expect(r.category).toBeNull();
    expect(r.priority).toBe('NORMAL');
  });

  test('Scenario 4.3: the guest confirmation arrives within 5 seconds', async () => {
    const token = makeValidToken(101);
    const start = Date.now();
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('technical'), description: 'tap leaking' });
    const elapsed = Date.now() - start;

    expect(res.status).toBe(201);
    expect(elapsed).toBeLessThan(5000);
  });

  // Variants of scenario 4.1 (keyword fallback classifies a request): since #64
  // the database seeds Category.nameEN as "Technical", "Room service" and
  // "Housekeeping". The fallback is given these real names and must return one of
  // them, or a rate-limited / offline request (classifyByRules) gets no category.
  // Before fix/triage-category-names the match was on the lower-case code, so both
  // of these returned null.
  const DB_NAMES = ['Housekeeping', 'Technical', 'Room service'];

  test('Scenario 4.1b: fallback returns the English category name seeded since #64', () => {
    const r = triage.classifyByRules('the tap is leaking', DB_NAMES);
    expect(r.source).toBe('RULES');
    expect(r.category).toBe('Technical');
  });

  test('Scenario 4.1c: a spaced name ("Room service") is matched from its "roomService" code', () => {
    const r = triage.classifyByRules('can I order breakfast', DB_NAMES);
    expect(r.source).toBe('RULES');
    expect(r.category).toBe('Room service');
  });
});
