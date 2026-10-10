'use strict';

/**
 * US-LC-10 — Keep a history of every status change (backend-request-lifecycle.md)
 *
 * Each change makes exactly one history record (previous, new, actor type,
 * actor id when logged in, server timestamp), in chronological order. Time
 * metrics come from history: first response = first ASSIGNED record, resolution
 * = DONE record, even when a request was claimed, released and re-claimed.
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

// A request that was taken CREATED -> ASSIGNED -> IN_PROGRESS -> DONE -> RATED.
const FULL_LIFECYCLE_REQ = 'req-full-lifecycle';
// A request claimed, released, claimed again, then completed.
const RECLAIMED_REQ = 'req-reclaimed';

describe('US-LC-10 Keep a history of every status change', () => {
  test('Scenario 10.1: four records after creation, chronological, fully populated', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get(`/requests/${FULL_LIFECYCLE_REQ}/history`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    const records = res.body.records || [];
    // CREATED->ASSIGNED, ASSIGNED->IN_PROGRESS, IN_PROGRESS->DONE, DONE->RATED
    expect(records.length).toBe(4);

    // Chronological, non-decreasing timestamps.
    const times = records.map((r) => new Date(r.at).getTime());
    for (let i = 1; i < times.length; i++) {
      expect(times[i]).toBeGreaterThanOrEqual(times[i - 1]);
    }

    // Each record fully populated.
    for (const r of records) {
      expect(r.previousState).toBeDefined();
      expect(r.newState).toBeDefined();
      expect(r.actorType).toBeDefined();
      expect(r.at).toBeDefined();
    }
  });

  test('Scenario 10.2: metrics use first ASSIGNED and the DONE record', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const res = await request(app)
      .get(`/requests/${RECLAIMED_REQ}`)
      .set('Authorization', bearer(mgr));

    expect(res.status).toBe(200);
    // firstResponseMs measured to the FIRST ASSIGNED record (before the release),
    // resolutionMs measured to the DONE record.
    expect(res.body.metrics).toBeDefined();
    expect(res.body.metrics || {}).toHaveProperty('firstResponseMs');
    expect(typeof (res.body.metrics || {}).firstResponseMs).toBe('number');
    expect(typeof res.body.metrics.resolutionMs).toBe('number');
    expect(res.body.metrics.firstResponseMs).toBeLessThanOrEqual(res.body.metrics.resolutionMs);
  });
});
