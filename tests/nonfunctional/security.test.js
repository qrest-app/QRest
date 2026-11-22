'use strict';

/**
 * Non-functional: SECURITY (QA extra, requested by the team lead)
 *
 * These are quality-attribute tests, not single user stories. Each one is traced
 * to a design decision in the requirements so it is defensible in review:
 *   - no username enumeration .......... backend-auth.md US-AUTH-01 s1.2
 *   - tampered JWT rejected ............ backend-auth.md US-AUTH-04 s4.3
 *   - QR signing key never leaks ....... backend-qr-access.md US-QR-04
 *   - password/hash never returned ..... backend-auth.md US-AUTH-05 s5.2
 *   - room comes from token, not body .. backend-qr-access.md D-QR-2
 *   - injection in description is inert  (defensive; description is stored as text)
 *   - unauth access to protected routes  backend-auth.md US-AUTH-04 s4.1
 *
 * FAIL-BY-DESIGN against the empty stub — same contract as the functional suite.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const {
  makeValidToken,
  tamperRoom,
  GARBAGE_TOKEN,
  TEST_QR_SECRET,
  bearer,
  ACCOUNTS,
} = require('../support/helpers');
const { categoryId, departmentId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('Security: authentication', () => {
  test('login does not reveal whether a username exists (same 401 + message)', async () => {
    const wrongPw = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.housekeepingA.username, password: 'nope' });
    const unknown = await request(app)
      .post('/auth/login')
      .send({ username: 'ghost-user', password: 'nope' });

    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body.message).toBe(wrongPw.body.message);
  });

  test('a tampered JWT (role elevated to admin) is rejected with 401', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ role: 'admin' })).toString('base64url');
    const forged = `${header}.${body}.not-a-valid-signature`;

    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(forged))
      .send({ number: 500 });
    expect(res.status).toBe(401);
  });

  test('protected endpoints reject requests with no credentials (401)', async () => {
    const endpoints = [
      ['get', '/staff/requests'],
      ['get', '/dashboard/metrics'],
      ['post', '/admin/rooms'],
    ];
    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });
});

describe('Security: secret and data exposure', () => {
  test('the QR signing key never appears in a resolve response', async () => {
    const token = makeValidToken(101);
    const res = await request(app).get(`/g/${token}/resolve`);
    // Precondition: the endpoint actually resolves the room. Without this a
    // blank stub response would pass the "no secret" check vacuously.
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ room: '101' });

    const blob = JSON.stringify(res.body) + JSON.stringify(res.headers);
    expect(blob).not.toContain(TEST_QR_SECRET);
  });

  test('no user-bearing response includes a password or password hash', async () => {
    const admin = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.admin.username, password: ACCOUNTS.admin.password });
    const create = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(admin.body && admin.body.accessToken))
      .send({ username: 'sec-check', role: 'STAFF', departmentId: departmentId('housekeeping'), password: 's3cret' });

    // Precondition: the account is actually created and returned, otherwise a
    // blank stub body passes the "no secret" check vacuously.
    expect(create.status).toBe(201);
    expect(create.body.username).toBe('sec-check');

    const blob = JSON.stringify(create.body);
    expect(blob).not.toContain('s3cret');
    expect(blob.toLowerCase()).not.toContain('passwordhash');
  });
});

describe('Security: input handling', () => {
  test('the room is taken from the token, not a room field in the body (D-QR-2)', async () => {
    const token = makeValidToken(101);
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ room: '102', categoryId: categoryId('housekeeping'), description: 'Towels' });
    expect(res.status).toBe(201);
    expect(res.body.room).toBe('101');
  });

  test('a SQL/script-looking description is stored verbatim as text, not executed', async () => {
    const token = makeValidToken(101);
    const nasty = "'; DROP TABLE requests; -- <script>alert(1)</script>";
    const res = await request(app)
      .post(`/g/${token}/requests`)
      .send({ categoryId: categoryId('housekeeping'), description: nasty });

    expect(res.status).toBe(201);
    // Stored exactly as written (US-FORM-02 s2.1): proves it was treated as data.
    expect(res.body.description).toBe(nasty);
  });

  test('a tampered QR token is refused before any request is created (401)', async () => {
    const tampered = tamperRoom(makeValidToken(101), 102);
    const res = await request(app)
      .post(`/g/${tampered}/requests`)
      .send({ categoryId: categoryId('housekeeping'), description: 'x' });
    expect(res.status).toBe(401);
  });
});
