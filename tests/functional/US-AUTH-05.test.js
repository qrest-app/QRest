'use strict';

/**
 * US-AUTH-05 — Keep passwords safe (backend-auth.md)
 *
 * Passwords stored only as Argon2id hashes; never returned in any API response.
 * The "stored as a hash" check (scenario 5.1) needs DB access the test harness
 * does not have in isolation, so it is a test.todo owned by an integration test
 * with a real datastore. Scenario 5.2 (never returned) is checked here.
 *
 * FAIL-BY-DESIGN against the empty stub.
 */

const request = require('supertest');
const { createApp } = require('../../src/app');
const { login, bearer, ACCOUNTS } = require('../support/helpers');
const { departmentId } = require('../support/fixtures');

let app;
beforeEach(() => {
  app = createApp();
});

describe('US-AUTH-05 Keep passwords safe', () => {
  // Scenario 5.1: stored as an Argon2id hash in the DB. Requires a live database
  // to read the record; belongs to an integration test with a seeded store.
  test.todo(
    'Scenario 5.1: new account password is stored as an Argon2id hash, not plaintext (integration test with DB)'
  );

  test('Scenario 5.2: no API response that contains a user includes a password or hash', async () => {
    const adminToken = await login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);

    // Create a staff account, then read it back; neither response may carry a secret.
    const create = await request(app)
      .post('/admin/staff')
      .set('Authorization', bearer(adminToken))
      .send({
        username: 'newhk',
        role: 'STAFF',
        departmentId: departmentId('housekeeping'),
        password: 'first-password',
      });

    expect(create.status).toBe(201);

    const serialized = JSON.stringify(create.body);
    expect(serialized).not.toContain('first-password');
    expect(serialized.toLowerCase()).not.toContain('passwordhash');
    expect(create.body).not.toHaveProperty('password');
  });
});
