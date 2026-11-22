'use strict';

/**
 * US-ADMIN-04 — Print room QR codes (hotel-administration.md)
 *
 * PNG for one room decodes to that room's guest link. PDF for several rooms has
 * one page per room with the QR and the room number as text. In production the
 * link uses the production address (D-ADMIN-4).
 *
 * The PNG-decode and PDF-structure assertions need image/PDF parsing; those are
 * flagged as todo for an integration test. The HTTP contract and content types
 * are asserted here.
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

describe('US-ADMIN-04 Print room QR codes', () => {
  test('Scenario 4.1: PNG for one room -> 200 image/png', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
    const res = await request(app)
      .get('/admin/rooms/101/qr.png')
      .set('Authorization', bearer(admin));

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/image\/png/);
  });

  // Decoding the PNG back to the room link needs an image decoder.
  test.todo('Scenario 4.1b: the PNG decodes to the room 101 guest link (integration, image decode)');

  test('Scenario 4.2: PDF for several rooms -> 200 application/pdf', async () => {
    const admin = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
    const res = await request(app)
      .post('/admin/rooms/qr.pdf')
      .set('Authorization', bearer(admin))
      // Both rooms are seeded; the service answers 400 for an unknown room.
      .send({ roomNumbers: ['101', '102'] });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
  });

  // One page per room, each with the QR and the room number as readable text.
  test.todo('Scenario 4.2b: the PDF has one page per room with the number as text (integration, PDF parse)');

  test('Scenario 4.3: in production the link uses the production address (D-ADMIN-4)', async () => {
    // CHANGED (Güney 3): no X-Environment header. The base URL comes from env
    // config (PUBLIC_GUEST_BASE_URL), read when the app is created. Assertion stays.
    const prev = process.env.PUBLIC_GUEST_BASE_URL;
    process.env.PUBLIC_GUEST_BASE_URL = 'https://qrest.example';
    try {
      const prodApp = createApp();
      const admin = await login(prodApp, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
      const res = await request(prodApp)
        .post('/admin/rooms/101/qr')
        .set('Authorization', bearer(admin));

      expect(res.status).toBe(200);
      expect(res.body.link).toBeDefined();
      expect(res.body.link).toMatch(/^https:\/\/.*\/g\//);
    } finally {
      if (prev === undefined) delete process.env.PUBLIC_GUEST_BASE_URL;
      else process.env.PUBLIC_GUEST_BASE_URL = prev;
    }
  });
});
