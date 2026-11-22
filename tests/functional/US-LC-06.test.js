'use strict';

/**
 * US-LC-06 — Cancel a request as a guest (backend-request-lifecycle.md)
 *
 * Guest cancels CREATED/ASSIGNED -> CANCELLED. Cancelling IN_PROGRESS -> 403
 * (D-2, manager only). Cancelling another room's request -> 403.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken } = require('../support/helpers');
const { createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-LC-06 Cancel a request as a guest', () => {
  test('Scenario 6.1: guest cancels CREATED/ASSIGNED of own room -> CANCELLED', async () => {
    const { id } = await createRequest({ roomNumber: '101', status: 'CREATED' });
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests/${id}/cancel`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');
  });

  test('Scenario 6.2: guest cancels IN_PROGRESS -> 403, still IN_PROGRESS (D-2)', async () => {
    const { id } = await createRequest({ roomNumber: '101', status: 'IN_PROGRESS', assignee: 'hkA' });
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests/${id}/cancel`);

    expect(res.status).toBe(403);
  });

  test('Scenario 6.3: guest of room 101 cancels a room 102 request -> 403', async () => {
    const { id } = await createRequest({ roomNumber: '102', status: 'CREATED' });
    const token101 = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token101}/requests/${id}/cancel`);

    expect(res.status).toBe(403);
  });
});
