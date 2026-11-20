'use strict';

/**
 * US-AI-05 — Protect guest data (ai-triage.md)
 *
 * The model call contains only the description and the category names — no room
 * number, no photo, no guest or staff identifier.
 *
 * Verified by capturing what the triage layer would send to the provider. In
 * the real implementation the provider client is injected; the test passes a
 * spy and inspects the payload. Against the stub, suggest() returns undefined
 * and never calls the spy, so the assertion that the spy was called fails.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const triage = require('../../src/triage');

describe('US-AI-05 Protect guest data', () => {
  test('Scenario 5.1: only description + category names are sent to the model', () => {
    const sent = [];
    const spyProvider = {
      complete: (payload) => {
        sent.push(payload);
        return JSON.stringify({ category: 'technical', priority: 'HIGH' });
      },
    };

    triage.suggest({
      description: 'The sink is blocked',
      categories: ['housekeeping', 'technical', 'roomService'],
      room: '101',
      photoUrl: 'https://example/r2/photo.jpg',
      guestId: 'guest-xyz',
      provider: spyProvider,
    });

    // The provider must have been called exactly once...
    expect(sent.length).toBe(1);
    const payload = JSON.stringify(sent[0]);
    // ...with the description and category names...
    expect(payload).toContain('The sink is blocked');
    // ...and NOTHING that identifies the room, the photo, or a person.
    expect(payload).not.toContain('101');
    expect(payload).not.toContain('photo');
    expect(payload).not.toContain('guest-xyz');
  });
});
