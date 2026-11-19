'use strict';

/**
 * US-ADMIN-02 — Manage staff accounts (hotel-administration.md)
 *
 * Create (can log in, sees own queue), duplicate username -> 409, staff role
 * without department -> 400, deactivate (can no longer log in; work still
 * counts), deactivate while owning open requests -> 409 naming them (D-ADMIN-2),
 * reset password, last admin -> 409.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { createRequest, createStaff, departmentId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

async function asAdmin() {
  return login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
}

describe('US-ADMIN-02 Manage staff accounts', () => {
  test('Scenario 2.1: create a housekeeping account -> can log in', async () => {
    const admin = await asAdmin();
    // CHANGED (Güney 7): role uppercase; department by id.
    const create = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(admin))
      .send({ username: 'newhk', role: 'STAFF', departmentId: departmentId('housekeeping'), password: 'pw1' });
    expect(create.status).toBe(201);

    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: 'newhk', password: 'pw1' });
    expect(loginRes.status).toBe(200);
  });

  test('Scenario 2.2: duplicate username -> 409', async () => {
    const admin = await asAdmin();
    // CHANGED (Güney 7): role uppercase; department by id.
    const res = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(admin))
      .send({ username: ACCOUNTS.housekeepingA.username, role: 'STAFF', departmentId: departmentId('housekeeping'), password: 'pw' });
    expect(res.status).toBe(409);
  });

  test('Scenario 2.3: staff role with no department -> 400', async () => {
    const admin = await asAdmin();
    // CHANGED (Güney 7): role uppercase.
    const res = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(admin))
      .send({ username: 'nodept', role: 'STAFF', password: 'pw' });
    expect(res.status).toBe(400);
  });

  test('Scenario 2.4: deactivate an account with no open requests -> cannot log in', async () => {
    const admin = await asAdmin();
    // CHANGED (Güney 1): the destructive test uses its OWN staff account, not a
    // seed account, created directly through the fixtures with no open requests.
    const tempPassword = 'pw-temp-24';
    await createStaff('tempstaff24', { role: 'STAFF', department: 'housekeeping', password: tempPassword });

    const res = await request(app)
      .post('/admin/staff/tempstaff24/deactivate')
      .set('Authorization', bearer(admin));
    expect(res.status).toBe(200);

    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: 'tempstaff24', password: tempPassword });
    expect(loginRes.status).toBe(401);
  });

  test('Scenario 2.5: deactivate while owning open requests -> 409 naming them (D-ADMIN-2)', async () => {
    const admin = await asAdmin();
    // housekeepingA owns an open (ASSIGNED) request.
    await createRequest({ status: 'ASSIGNED', assignee: 'hkA' });
    const res = await request(app)
      .post(`/admin/staff/${ACCOUNTS.housekeepingA.username}/deactivate`)
      .set('Authorization', bearer(admin));

    expect(res.status).toBe(409);
    expect(Array.isArray(res.body.openRequests)).toBe(true);
    expect(res.body.openRequests.length).toBeGreaterThan(0);
  });

  test('Scenario 2.6: reset a password -> old fails, new works', async () => {
    const admin = await asAdmin();
    const reset = await request(app)
      .post(`/admin/staff/${ACCOUNTS.technicalA.username}/password`)
      .set('Authorization', bearer(admin))
      .send({ password: 'brand-new-pw' });
    expect(reset.status).toBe(200);

    const oldPw = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.technicalA.username, password: ACCOUNTS.technicalA.password });
    expect(oldPw.status).toBe(401);

    const newPw = await request(app)
      .post('/auth/login')
      .send({ username: ACCOUNTS.technicalA.username, password: 'brand-new-pw' });
    expect(newPw.status).toBe(200);
  });

  test('Scenario 2.7: deactivating or demoting the last admin -> 409', async () => {
    const admin = await asAdmin();
    const res = await request(app)
      .post(`/admin/staff/${ACCOUNTS.admin.username}/deactivate`)
      .set('Authorization', bearer(admin));
    expect(res.status).toBe(409);
  });
});
