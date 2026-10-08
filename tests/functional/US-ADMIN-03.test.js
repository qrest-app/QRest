'use strict';

/**
 * US-ADMIN-03 — Manage request categories (hotel-administration.md)
 *
 * Add a category (TR+EN names, department, target) -> appears in both languages,
 * routed to the department. Invalid target (0, negative, non-integer) -> 400.
 * Remove -> no longer offered, existing requests keep it. Changing the target
 * does not re-measure existing requests (D-ADMIN-3).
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

async function asAdmin() {
  return login(app, ACCOUNTS.admin.username, ACCOUNTS.admin.password);
}

describe('US-ADMIN-03 Manage request categories', () => {
  test('Scenario 3.1: add a category -> shown in both languages, routed to department', async () => {
    const admin = await asAdmin();
    const add = await request(app)
      .post('/admin/categories')
      .set('Authorization', bearer(admin))
      .send({ nameTr: 'Tesisat', nameEn: 'Plumbing', department: 'technical', targetMinutes: 30 });
    expect(add.status).toBe(201);

    const en = await request(app).get('/categories?lang=en');
    const tr = await request(app).get('/categories?lang=tr');
    expect((en.body.categories || []).some((c) => c.name === 'Plumbing')).toBe(true);
    expect((tr.body.categories || []).some((c) => c.name === 'Tesisat')).toBe(true);
  });

  test.each([0, -5, 2.5])('Scenario 3.2: invalid target time %p -> 400', async (targetMinutes) => {
    const admin = await asAdmin();
    const res = await request(app)
      .post('/admin/categories')
      .set('Authorization', bearer(admin))
      .send({ nameTr: 'X', nameEn: 'X', department: 'technical', targetMinutes });
    expect(res.status).toBe(400);
  });

  test('Scenario 3.3: remove a category -> not offered, existing requests keep it', async () => {
    const admin = await asAdmin();

    // Precondition: the category is offered before removal. Without this, an
    // empty stub list would make the "not offered after removal" check pass
    // vacuously.
    const before = await request(app).get('/categories?lang=en');
    expect(before.status).toBe(200);
    expect((before.body.categories || []).some((c) => c.id === 'cat-technical')).toBe(true);

    const del = await request(app)
      .delete('/admin/categories/cat-technical')
      .set('Authorization', bearer(admin));
    expect(del.status).toBe(200);

    const after = await request(app).get('/categories?lang=en');
    expect((after.body.categories || []).some((c) => c.id === 'cat-technical')).toBe(false);
    // Existing requests keep the removed category.
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);
    const existing = await request(app)
      .get('/requests/req-in-removed-category')
      .set('Authorization', bearer(mgr));
    expect(existing.status).toBe(200);
    expect(existing.body.category).toBe('technical');
  });

  test('Scenario 3.4: changing the target does not re-measure existing requests (D-ADMIN-3)', async () => {
    const admin = await asAdmin();
    const mgr = await login(app, ACCOUNTS.manager.username, ACCOUNTS.manager.password);

    // Existing request created while target was 30 min.
    const change = await request(app)
      .patch('/admin/categories/cat-technical')
      .set('Authorization', bearer(admin))
      .send({ targetMinutes: 60 });
    expect(change.status).toBe(200);

    const existing = await request(app)
      .get('/requests/req-created-under-30min-target')
      .set('Authorization', bearer(mgr));
    expect(existing.status).toBe(200);
    // Still measured against 30, not 60.
    expect(existing.body.targetMinutes).toBe(30);
  });
});
