'use strict';

/**
 * US-LC-05 — Reassign a request (backend-request-lifecycle.md, D-5)
 *
 * A manager moves an ASSIGNED request to another same-department staff member.
 * Status stays ASSIGNED, owner becomes B, and one history record stores the
 * previous and new owner.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { createRequest, userId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-LC-05 Reassign a request', () => {
  test('Scenario 5.1: manager reassigns A -> B; status ASSIGNED, owner B, history records the change', async () => {
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const { id } = await createRequest({ status: 'ASSIGNED', assignee: 'hkA' });

    const res = await request(app)
      .post(`/requests/${id}/reassign`)
      .set('Authorization', bearer(mgr))
      .send({ staffId: userId('hkB') }); // CHANGED (Güney 5): staffId (uuid), not { to: username }

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ASSIGNED');
    expect(res.body.assignee).toBe(ACCOUNTS.housekeepingB.username);

    const history = await request(app)
      .get(`/requests/${id}/history`)
      .set('Authorization', bearer(mgr));
    expect(history.status).toBe(200);
    const reassignRecord = (history.body.records || []).find(
      (r) => r.previousOwner === ACCOUNTS.housekeepingA.username &&
             r.newOwner === ACCOUNTS.housekeepingB.username
    );
    expect(reassignRecord).toBeDefined();
  });
});
