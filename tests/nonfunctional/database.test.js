'use strict';

/**
 * Non-functional: DATABASE INTEGRITY AND SECURITY (Issue #15, D4 and B3)
 *
 * Owner of the schema: Zeynep (WBS 5.2). Reviewer of tests/: Abed.
 *
 * Two layers are tested for each rule:
 *   1. the database itself (Prisma, no API): the constraint in schema.prisma
 *      refuses the second row even if a bug in the API let it through;
 *   2. the API: it answers with the right code and leaves exactly one row.
 *
 * Traced to:
 *   - one username .................... hotel-administration.md US-ADMIN-02 s2.2  (User.username @unique)
 *   - one room number ................. hotel-administration.md US-ADMIN-01 s1.2  (Room.roomNumber @unique)
 *   - one rating per request .......... backend-request-lifecycle.md US-LC-08    (Rating.requestId @unique)
 *   - idempotent request creation ..... request-form.md US-FORM-04 s4.2          (@@unique([roomId, idempotencyKey]))
 *   - password stored as Argon2id ..... backend-auth.md US-AUTH-05 s5.1
 *   - no password or secret in answers  backend-auth.md US-AUTH-05 s5.2, backend-qr-access.md US-QR-04
 *
 * Every test builds its rows through tests/support/fixtures.js; the database is
 * reset before each test (tests/support/setup-db.js).
 */

const request = require('supertest');
const argon2 = require('argon2');
const { createApp } = require('../../src/app');
const { makeValidToken, login, bearer, ACCOUNTS, TEST_QR_SECRET } = require('../support/helpers');
const { prisma, categoryId, departmentId, roomId, createRequest } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

const UNIQUE_VIOLATION = { code: 'P2002' };

/** A minimal Request row written directly to the database (no API). */
function requestRow(roomNumber, idempotencyKey) {
  return {
    roomId: roomId(roomNumber),
    categoryId: categoryId('housekeeping'),
    description: 'db constraint check',
    status: 'CREATED',
    priority: 'NORMAL',
    slaTargetMinutes: 30,
    triageSource: 'NONE',
    idempotencyKey,
  };
}

const asAdmin = () => login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);

describe('Database: unique constraints in the schema (B3)', () => {
  test('US-ADMIN-02 s2.2: the database refuses a second user with the same username', async () => {
    const existing = await prisma.user.findUnique({ where: { username: 'hkA' } });
    expect(existing).not.toBeNull();

    await expect(
      prisma.user.create({
        data: { username: 'hkA', passwordHash: existing.passwordHash, role: 'STAFF', departmentId: departmentId('housekeeping') },
      }),
    ).rejects.toMatchObject(UNIQUE_VIOLATION);
    expect(await prisma.user.count({ where: { username: 'hkA' } })).toBe(1);
  });

  test('US-ADMIN-01 s1.2: the database refuses a second room with the same number', async () => {
    await expect(prisma.room.create({ data: { roomNumber: '101' } })).rejects.toMatchObject(UNIQUE_VIOLATION);
    expect(await prisma.room.count({ where: { roomNumber: '101' } })).toBe(1);
  });

  test('US-LC-08: the database refuses a second rating for the same request', async () => {
    const { id } = await createRequest({ roomNumber: '101', status: 'RATED', assignee: 'hkA', ratingScore: 4 });
    expect(await prisma.rating.count({ where: { requestId: id } })).toBe(1);

    await expect(prisma.rating.create({ data: { requestId: id, score: 1 } })).rejects.toMatchObject(UNIQUE_VIOLATION);
    const rating = await prisma.rating.findUnique({ where: { requestId: id } });
    expect(rating.score).toBe(4);
  });

  test('US-FORM-04 s4.2: the database refuses a second request with the same room and idempotency key', async () => {
    await prisma.request.create({ data: requestRow('101', 'key-1') });
    await expect(prisma.request.create({ data: requestRow('101', 'key-1') })).rejects.toMatchObject(UNIQUE_VIOLATION);
    expect(await prisma.request.count({ where: { idempotencyKey: 'key-1' } })).toBe(1);
  });

  test('US-FORM-04 s4.2: the same key in another room, and requests with no key, are not duplicates', async () => {
    await prisma.request.create({ data: requestRow('101', 'key-2') });
    await prisma.request.create({ data: requestRow('102', 'key-2') });
    // NULL keys never collide in PostgreSQL: a form sent without clientRequestId is always a new request.
    await prisma.request.create({ data: requestRow('101', null) });
    await prisma.request.create({ data: requestRow('101', null) });

    expect(await prisma.request.count({ where: { idempotencyKey: 'key-2' } })).toBe(2);
    expect(await prisma.request.count({ where: { roomId: roomId('101'), idempotencyKey: null } })).toBe(2);
  });
});

describe('Database: the API keeps exactly one row (D4)', () => {
  test('US-ADMIN-01 s1.2: adding room 101 again -> 409 ALREADY_EXISTS, still one room 101', async () => {
    const res = await request(app)
      .post('/admin/rooms')
      .set('Authorization', bearer(await asAdmin()))
      .send({ roomNumber: '101' });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ALREADY_EXISTS');
    expect(await prisma.room.count({ where: { roomNumber: '101' } })).toBe(1);
  });

  test('US-ADMIN-02 s2.2: creating user hkA again -> 409 ALREADY_EXISTS, still one hkA, password unchanged', async () => {
    const before = await prisma.user.findUnique({ where: { username: 'hkA' } });
    const res = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(await asAdmin()))
      .send({ username: 'hkA', password: 'pw-takeover', role: 'STAFF', departmentId: departmentId('housekeeping') });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ALREADY_EXISTS');
    expect(await prisma.user.count({ where: { username: 'hkA' } })).toBe(1);
    const after = await prisma.user.findUnique({ where: { username: 'hkA' } });
    expect(after.passwordHash).toBe(before.passwordHash);
  });

  test('US-LC-08: rating a request twice -> the second answer is 409, one rating with the first score', async () => {
    const { id } = await createRequest({ roomNumber: '101', status: 'DONE', assignee: 'hkA' });
    const token = makeValidToken(101);

    const first = await request(app).post(`/g/${token}/requests/${id}/rate`).send({ score: 4 });
    expect(first.status).toBe(200);
    const second = await request(app).post(`/g/${token}/requests/${id}/rate`).send({ score: 1 });
    expect(second.status).toBe(409);

    expect(await prisma.rating.count({ where: { requestId: id } })).toBe(1);
    const rating = await prisma.rating.findUnique({ where: { requestId: id } });
    expect(rating.score).toBe(4);
  });

  test('US-FORM-04 s4.2: the same clientRequestId twice -> 201 then 200 with the same request, one row', async () => {
    const token = makeValidToken(101);
    const form = { categoryId: categoryId('housekeeping'), description: 'Towels', clientRequestId: 'idem-seq-1' };

    const first = await request(app).post(`/g/${token}/requests`).send(form);
    const repeat = await request(app).post(`/g/${token}/requests`).send(form);

    expect(first.status).toBe(201);
    expect(repeat.status).toBe(200);
    expect(repeat.body.id).toBe(first.body.id);
    expect(await prisma.request.count({ where: { idempotencyKey: 'idem-seq-1' } })).toBe(1);
  });

  test('US-FORM-04 s4.2: two parallel submits with the same clientRequestId leave one row', async () => {
    const token = makeValidToken(101);
    const form = { categoryId: categoryId('housekeeping'), description: 'Towels', clientRequestId: 'idem-par-1' };

    const answers = await Promise.all([
      request(app).post(`/g/${token}/requests`).send(form),
      request(app).post(`/g/${token}/requests`).send(form),
    ]);

    expect(answers.map((a) => a.status).sort()).toEqual([200, 201]);
    expect(await prisma.request.count({ where: { idempotencyKey: 'idem-par-1' } })).toBe(1);
  });

  test('US-FORM-04 s4.2: the same clientRequestId from another room is a new request', async () => {
    const form = { categoryId: categoryId('housekeeping'), description: 'Towels', clientRequestId: 'idem-rooms-1' };

    const a = await request(app).post(`/g/${makeValidToken(101)}/requests`).send(form);
    const b = await request(app).post(`/g/${makeValidToken(102)}/requests`).send(form);

    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.id).not.toBe(a.body.id);
    expect(await prisma.request.count({ where: { idempotencyKey: 'idem-rooms-1' } })).toBe(2);
  });
});

describe('Security: passwords and secrets (D4)', () => {
  test('US-AUTH-05 s5.1: a new account password is stored as an Argon2id hash, not as plain text', async () => {
    const password = 'pw-first-db-check';
    const res = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(await asAdmin()))
      .send({ username: 'dbhash1', password, role: 'STAFF', departmentId: departmentId('housekeeping') });
    expect(res.status).toBe(201);

    const user = await prisma.user.findUnique({ where: { username: 'dbhash1' } });
    expect(user).not.toBeNull();
    expect(user.passwordHash).not.toContain(password);
    expect(user.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(await argon2.verify(user.passwordHash, password)).toBe(true);
  });

  test('US-AUTH-05 s5.2, US-QR-04: no answer contains a password, a hash, the idempotency key or a server secret', async () => {
    const adminToken = await asAdmin();
    const staffToken = await login(app, ACCOUNTS.housekeepingA.username, ACCOUNTS.housekeepingA.password);
    expect(adminToken).toBeDefined();
    expect(staffToken).toBeDefined();

    const assigned = await createRequest({ roomNumber: '101', status: 'ASSIGNED', assignee: 'hkA' });
    const guestToken = makeValidToken(101);

    const answers = {
      login: await request(app)
        .post('/auth/login')
        .send({ username: ACCOUNTS.admin.username, password: ACCOUNTS.admin.password }),
      staffCreate: await request(app)
        .post('/admin/staff')
        .set('Authorization', bearer(adminToken))
        .send({ username: 'dbsecret1', password: 'pw-secret-first', role: 'STAFF', departmentId: departmentId('housekeeping') }),
      staffList: await request(app).get('/admin/staff').set('Authorization', bearer(adminToken)),
      staffQueue: await request(app).get('/staff/requests').set('Authorization', bearer(staffToken)),
      staffRead: await request(app).get(`/requests/${assigned.id}`).set('Authorization', bearer(staffToken)),
      guestCreate: await request(app)
        .post(`/g/${guestToken}/requests`)
        .send({ categoryId: categoryId('housekeeping'), description: 'Water', clientRequestId: 'secret-idem-key-1' }),
      guestList: await request(app).get(`/g/${guestToken}/requests`),
      guestRead: await request(app).get(`/g/${guestToken}/requests/${assigned.id}`),
    };

    const forbidden = [
      ...Object.values(ACCOUNTS).map((a) => a.password),
      'pw-secret-first',
      '$argon2',
      'passwordhash',
      TEST_QR_SECRET,
      process.env.JWT_SECRET,
    ].filter(Boolean);
    // The guest views leave out who holds the request and the stored keys (request-json.ts, components.md 4).
    const forbiddenForGuest = ['secret-idem-key-1', 'idempotencykey', 'imageobjectkey', 'assignedstaffid'];

    for (const [name, res] of Object.entries(answers)) {
      // Precondition: each route really answered, so an empty body cannot pass vacuously.
      expect({ name, status: res.status }).toEqual({ name, status: name === 'guestCreate' || name === 'staffCreate' ? 201 : 200 });

      const blob = (JSON.stringify(res.body) + JSON.stringify(res.headers)).toLowerCase();
      for (const secret of forbidden) {
        expect({ name, leaks: blob.includes(secret.toLowerCase()) }).toEqual({ name, leaks: false });
      }
      if (name.startsWith('guest')) {
        for (const field of forbiddenForGuest) {
          expect({ name, leaks: blob.includes(field) }).toEqual({ name, leaks: false });
        }
      }
    }
  });
});
