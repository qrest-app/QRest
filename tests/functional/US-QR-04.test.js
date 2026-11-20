'use strict';

/**
 * US-QR-04 — Keep the signing key secret (backend-qr-access.md)
 *
 * The HMAC signing key must never appear in any API response or the guest
 * bundle. This test checks the API-response side (the bundle side is a build
 * check owned by the frontend).
 *
 * FAIL-BY-DESIGN against the empty stub: the resolve endpoint returns empty 200,
 * so the "token resolves correctly" precondition fails, and the suite stays red
 * until the backend both works AND withholds the key.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken } = require('../support/helpers');
const { TEST_QR_SECRET } = require('../support/helpers');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-QR-04 Keep the signing key secret', () => {
  test('Scenario 4.1: the signing key is never present in an API response', async () => {
    const token = makeValidToken(101);
    const res = await request(app).get(`/g/${token}/resolve`);

    // Precondition: endpoint actually works (positive check, fails on empty stub).
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ room: '101' });

    // The secret must not leak anywhere in the serialized response.
    const serialized = JSON.stringify(res.body) + JSON.stringify(res.headers);
    expect(serialized).not.toContain(TEST_QR_SECRET);
    expect(serialized.toLowerCase()).not.toContain('qr_secret');
  });
});
