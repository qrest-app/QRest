'use strict';

/**
 * US-LC-09 — Reject invalid status changes (backend-request-lifecycle.md)
 *
 * Every status change that is NOT in the transition table (section 3) must be
 * rejected with HTTP 409 and leave the status unchanged. This is one
 * parameterized test that runs once per forbidden (from -> to) cell.
 *
 * The transition table's ALLOWED cells (from the spec):
 *   CREATED     -> ASSIGNED, CANCELLED
 *   ASSIGNED    -> CREATED, IN_PROGRESS, CANCELLED
 *   IN_PROGRESS -> DONE, CANCELLED
 *   DONE        -> RATED
 *   RATED       -> (none, terminal)
 *   CANCELLED   -> (none, terminal)
 *
 * Every other (from -> to) pair, excluding a state to itself, is forbidden and
 * must return 409.
 *
 * FAIL-BY-DESIGN against the empty stub.
 *
 * NOTE: 409 is for a transition that is not in the table at all (this story).
 * 403 is a different case — a transition that IS allowed but the caller is the
 * wrong actor — covered in the per-action stories (US-LC-02/03/06).
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

const STATES = ['CREATED', 'ASSIGNED', 'IN_PROGRESS', 'DONE', 'RATED', 'CANCELLED'];

const ALLOWED = {
  CREATED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['CREATED', 'IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['DONE', 'CANCELLED'],
  DONE: ['RATED'],
  RATED: [],
  CANCELLED: [],
};

// createRequest options that land a fresh request in each starting state.
const OPTS_FOR_STATE = {
  CREATED: { status: 'CREATED' },
  ASSIGNED: { status: 'ASSIGNED', assignee: 'hkA' },
  IN_PROGRESS: { status: 'IN_PROGRESS', assignee: 'hkA' },
  DONE: { status: 'DONE', assignee: 'hkA' },
  RATED: { status: 'RATED', assignee: 'hkA' },
  CANCELLED: { status: 'CANCELLED' },
};

// Build the list of forbidden (from -> to) pairs: every ordered pair of distinct
// states where `to` is not in ALLOWED[from].
const forbidden = [];
for (const from of STATES) {
  for (const to of STATES) {
    if (from === to) continue;
    if (!ALLOWED[from].includes(to)) {
      forbidden.push([from, to]);
    }
  }
}

describe('US-LC-09 Reject invalid status changes (one test per forbidden cell)', () => {
  test('sanity: the forbidden set has the expected size', () => {
    // 6 states -> 30 ordered distinct pairs; 8 are allowed; 22 forbidden.
    const allowedCount = Object.values(ALLOWED).reduce((n, arr) => n + arr.length, 0);
    expect(allowedCount).toBe(8);
    expect(forbidden.length).toBe(30 - allowedCount); // 22
  });

  test.each(forbidden)(
    'Scenario 9.1: %s -> %s is forbidden -> HTTP 409, status unchanged',
    async (from, to) => {
      const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
      const { id: reqId } = await createRequest(OPTS_FOR_STATE[from]);

      const res = await request(app)
        .post(`/requests/${reqId}/transition`)
        .set('Authorization', bearer(mgr))
        .send({ status: to });

      expect(res.status).toBe(409);

      // Status must be unchanged.
      const after = await request(app)
        .get(`/requests/${reqId}`)
        .set('Authorization', bearer(mgr));
      expect(after.status).toBe(200);
      expect(after.body.status).toBe(from);
    }
  );
});
