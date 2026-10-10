'use strict';

/**
 * US-AI-03 — Suggest who should take the request (ai-triage.md)
 *
 * Suggest the least-busy active staff member in the right department. Never
 * suggest someone from another department. Nobody available -> empty, request
 * still created.
 *
 * Unit-level against src/triage.js suggestAssignee (stub -> fails by design).
 * "Open requests" = ASSIGNED or IN_PROGRESS owned by that person.
 */

const triage = require('../../src/triage');

describe('US-AI-03 Suggest who should take the request', () => {
  test('Scenario 3.1: pick the least busy housekeeping staff member (B has fewer)', () => {
    const staff = [
      { username: 'A', department: 'housekeeping', active: true, openRequests: 3 },
      { username: 'B', department: 'housekeeping', active: true, openRequests: 1 },
    ];
    const assignee = triage.suggestAssignee('housekeeping', staff);
    expect(assignee).toBe('B');
  });

  test('Scenario 3.2: never suggest someone from another department', () => {
    const staff = [
      { username: 'T', department: 'technical', active: true, openRequests: 0 },
    ];
    const assignee = triage.suggestAssignee('housekeeping', staff);
    expect(assignee).toBeNull();
  });

  test('Scenario 3.3: nobody available -> null (request is still created elsewhere)', () => {
    const staff = [
      { username: 'T', department: 'technical', active: true, openRequests: 0 },
      { username: 'H', department: 'housekeeping', active: false, openRequests: 0 },
    ];
    const assignee = triage.suggestAssignee('housekeeping', staff);
    expect(assignee).toBeNull();
  });
});
