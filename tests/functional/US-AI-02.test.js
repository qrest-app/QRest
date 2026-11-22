'use strict';

/**
 * US-AI-02 — Use the suggestion without losing control (ai-triage.md)
 *
 * The suggested priority is applied; the suggested category is NOT (D-AI-2).
 * A request stays in the guest's category, flagged "suggested category differs".
 * A manager may re-categorise (only while CREATED) and a history record is kept.
 * Staff/manager may change the priority.
 *
 * Priority ordering within the queue is asserted via the staff queue endpoint.
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken, login, bearer, ACCOUNTS } = require('../support/helpers');
const { createRequest, seedVariant, categoryId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-AI-02 Use the suggestion without losing control', () => {
  test('Scenario 2.1: suggested priority HIGH is applied and sorts above NORMAL/LOW', async () => {
    const hk = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    // CHANGED (Güney 2): no ?seed= query — seed the variant, then plain request.
    await seedVariant('mixed-priorities');
    const res = await request(app)
      .get('/staff/requests')
      .set('Authorization', bearer(hk));

    expect(res.status).toBe(200);
    const list = res.body.requests || [];
    const priorities = list.map((r) => r.priority);
    // HIGH requests come before NORMAL before LOW.
    const rank = { HIGH: 0, NORMAL: 1, LOW: 2 };
    const ranks = priorities.map((p) => rank[p]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(ranks[0]).toBe(0); // at least one HIGH, at the top
  });

  test('Scenario 2.2: guest category kept; flagged when AI suggests another', async () => {
    const token = makeValidToken(101);
    // Guest chose housekeeping; AI will suggest technical ("socket sparking").
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('housekeeping'), description: 'The socket is sparking' });

    expect(res.status).toBe(201);
    expect(res.body.category).toBe('housekeeping');
    expect(res.body.suggestedCategoryDiffers).toBe(true);
  });

  test('Scenario 2.3: manager re-categorises a CREATED request; history records it (D-AI-5)', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const { id: reqId } = await createRequest({ category: 'housekeeping', status: 'CREATED' });
    const res = await request(app)
      .patch(`/requests/${reqId}/category`)
      .set('Authorization', bearer(mgr))
      .send({ categoryId: categoryId('technical') });

    expect(res.status).toBe(200);
    expect(res.body.category).toBe('technical');

    const history = await request(app)
      .get(`/requests/${reqId}/history`)
      .set('Authorization', bearer(mgr));
    // History records have no `type` field (components.md); a category change
    // is identified by its newCategoryId.
    const rec = (history.body.records || []).find((r) => r.newCategoryId === categoryId('technical'));
    expect(rec).toBeDefined();
  });

  test('Scenario 2.4: staff or manager can lower priority HIGH -> NORMAL', async () => {
    const hk = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    const { id } = await createRequest({ category: 'housekeeping', status: 'CREATED', priority: 'HIGH' });
    const res = await request(app)
      .patch(`/requests/${id}/priority`)
      .set('Authorization', bearer(hk))
      .send({ priority: 'NORMAL' });

    expect(res.status).toBe(200);
    expect(res.body.priority).toBe('NORMAL');
  });
});
