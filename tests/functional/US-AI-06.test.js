'use strict';

/**
 * US-AI-06 — Know how good the suggestions are (ai-triage.md)
 *
 * An evaluation over a labeled set (>=100 samples, half TR half EN) reports
 * category and priority accuracy per language, and must meet the D-AI-4 targets
 * (category >=85%, >=90% of HIGH-labeled recognised as HIGH).
 *
 * This is an evaluation harness, not a per-request test. The endpoint contract
 * is asserted here; the quality thresholds (6.2) depend on a real labeled set
 * and a working model, so that assertion is a todo until both exist.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-AI-06 Know how good the suggestions are', () => {
  test('Scenario 6.1: evaluation reports accuracy per language', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get('/triage/eval')
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    expect(res.body.sampleSize).toBeGreaterThanOrEqual(100);
    for (const lang of ['tr', 'en']) {
      expect(res.body[lang]).toBeDefined();
      expect(typeof res.body[lang].categoryAccuracy).toBe('number');
      expect(typeof res.body[lang].highRecall).toBe('number');
    }
  });

  // Scenario 6.2: the thresholds (category >=85%, HIGH recall >=90%) are a
  // quality gate over a real labeled set + working model. Keep it visible but
  // do not assert a number against an empty stub.
  test.todo('Scenario 6.2: category accuracy >= 85% and HIGH recall >= 90% (needs labeled set + model)');
});
