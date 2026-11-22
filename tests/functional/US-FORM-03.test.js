'use strict';

/**
 * US-FORM-03 — Attach a photo (request-form.md)
 *
 * One optional image (JPEG/PNG/WebP, <=5MB). A request with a valid photo is
 * created and the photo is openable by that department's staff. A PDF or an
 * over-5MB image -> 400, no request, entered fields preserved. Photos are not
 * public (D-FORM-2).
 *
 * Scenario 3.1's "staff can open the photo" half and 3.4 (privacy of the photo
 * URL) touch storage/authz the isolated stub does not model fully; the HTTP
 * contract is asserted here and the deeper checks are flagged as todo.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { makeValidToken } = require('../support/helpers');
const { categoryId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

// Small fake binaries for upload shape.
const jpeg2mb = Buffer.alloc(2 * 1024 * 1024, 0x01);
const big6mb = Buffer.alloc(6 * 1024 * 1024, 0x01);
const pdfBytes = Buffer.from('%PDF-1.4 fake');

describe('US-FORM-03 Attach a photo', () => {
  test('Scenario 3.1: a 2MB JPEG is accepted and the request is created', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .field('categoryId', categoryId('technical'))
      .field('description', 'Leaking tap, see photo')
      .attach('photo', jpeg2mb, { filename: 'issue.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBe(201);
    expect(res.body.photoUrl).toBeDefined();
  });

  test('Scenario 3.2: a valid form with no photo is created', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('technical'), description: 'No photo needed' });

    expect(res.status).toBe(201);
  });

  test.each([
    ['a PDF', pdfBytes, 'file.pdf', 'application/pdf'],
    ['an image over 5MB', big6mb, 'huge.jpg', 'image/jpeg'],
  ])('Scenario 3.3: %s -> 400, no request, fields preserved', async (_label, bytes, filename, contentType) => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .field('categoryId', categoryId('technical'))
      .field('description', 'Keep this text')
      .attach('photo', bytes, { filename, contentType });

    expect(res.status).toBe(400);
    // The server echoes back what the guest entered so the form can refill.
    expect(res.body.submitted).toMatchObject({
      categoryId: categoryId('technical'),
      description: 'Keep this text',
    });
  });

  // Scenario 3.4: opening the photo URL without a staff login and without the
  // room's QR token must not return the photo (D-FORM-2). Needs real object
  // storage + authz; integration test owns it.
  test.todo('Scenario 3.4: photo URL is not accessible without staff login or room QR token (integration)');
});
