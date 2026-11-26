'use strict';

/**
 * D1 unit tests — the request status-transition table (issue #26, group 1).
 *
 * These are pure functions (requests/transitions.js): no database, no HTTP, so the
 * unit test calls them directly. Loaded from the compiled API output, as src/app.js
 * does (`pnpm test` builds first). Each test is named after the user-story **scenario**
 * it checks (the scenario numbers of docs/requirements/backend-request-lifecycle.md),
 * with #26's case number in brackets, so ci/traceability-matrix.js links each to its
 * scenario. The rules are already built, so the tests start green; the TDD evidence
 * (D8) is the acceptance suite of PR #2.
 */

const { cellActors, TRANSITIONS, OPEN_STATUSES } = require('../../apps/api/dist/requests/transitions');

describe('Request lifecycle transition table (D1, #26 group 1)', () => {
  test('US-LC-02 2.1 (#26 1.1): a CREATED request is claimed by a department staff member or a manager', () => {
    expect(cellActors('CREATED', 'ASSIGNED')).toEqual(['STAFF_OF_DEPARTMENT', 'MANAGER']);
  });

  test('US-LC-03 3.1, 3.2 (#26 1.2): only the owner starts, then completes (ASSIGNED→IN_PROGRESS→DONE)', () => {
    expect(cellActors('ASSIGNED', 'IN_PROGRESS')).toEqual(['OWNER']);
    expect(cellActors('IN_PROGRESS', 'DONE')).toEqual(['OWNER']);
  });

  test('US-LC-04 4.1 (#26 1.3): only the owner releases a request (ASSIGNED→CREATED)', () => {
    expect(cellActors('ASSIGNED', 'CREATED')).toEqual(['OWNER']);
  });

  test('US-LC-06 6.1 (#26 1.4): a guest may cancel a CREATED or an ASSIGNED request', () => {
    expect(cellActors('CREATED', 'CANCELLED')).toContain('GUEST');
    expect(cellActors('ASSIGNED', 'CANCELLED')).toContain('GUEST');
  });

  test('US-LC-06 6.2 (#26 1.5): once IN_PROGRESS, only a manager cancels — not the guest (D-2)', () => {
    expect(cellActors('IN_PROGRESS', 'CANCELLED')).toEqual(['MANAGER']);
    expect(cellActors('IN_PROGRESS', 'CANCELLED')).not.toContain('GUEST');
  });

  test('US-LC-08 8.1 (#26 1.6): a guest rates a DONE request (DONE→RATED)', () => {
    expect(cellActors('DONE', 'RATED')).toEqual(['GUEST']);
  });

  test('US-LC-09 9.1 (#26 1.7): RATED and CANCELLED are terminal — no transition leaves them', () => {
    expect(TRANSITIONS.RATED).toEqual({});
    expect(TRANSITIONS.CANCELLED).toEqual({});
  });

  test('US-LC-09 9.1 (#26 1.8): a skipped step is forbidden (cellActors returns null → the API answers 409)', () => {
    const forbidden = [
      ['CREATED', 'DONE'],
      ['CREATED', 'IN_PROGRESS'],
      ['CREATED', 'RATED'],
      ['DONE', 'IN_PROGRESS'],
      ['DONE', 'CANCELLED'],
    ];
    for (const [from, to] of forbidden) {
      expect(cellActors(from, to)).toBeNull();
    }
  });

  // The open-queue set is not one lifecycle scenario, so this is a general test of US-LC-03.
  test('US-LC-03 (#26 1.9): the open statuses are exactly CREATED, ASSIGNED, IN_PROGRESS (the staff queue)', () => {
    expect(OPEN_STATUSES).toHaveLength(3);
    expect([...OPEN_STATUSES]).toEqual(expect.arrayContaining(['CREATED', 'ASSIGNED', 'IN_PROGRESS']));
    for (const closed of ['DONE', 'RATED', 'CANCELLED']) {
      expect(OPEN_STATUSES).not.toContain(closed);
    }
  });
});
