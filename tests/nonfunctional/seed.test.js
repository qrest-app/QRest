'use strict';

/**
 * Non-functional: SEED PASSWORDS AND MODES (Issue #15, B5, B6, D6; Zeynep's task 10)
 *
 * Owner of the seed: Zeynep (WBS 5.2). Reviewer of tests/: Abed.
 *
 * The seed (apps/api/prisma/seed.ts) is run as a separate process, exactly as
 * `pnpm db:seed` runs it on a laptop, in CI and on staging, with only the
 * environment changed:
 *   - unset SEED_* : the fixed local/CI passwords (pw-admin, ...), as before;
 *   - SEED_PASSWORD: one password for every demo account, the fixed ones refused;
 *   - fixed passwords on a database that is not local: refused, nothing written;
 *   - SEED_MODE=production: no demo data, one admin from ADMIN_USERNAME/ADMIN_PASSWORD,
 *     an existing admin left unchanged on a second run.
 * Decision of Güney, 2026-11-23 (CLAUDE.md section 1, "Seed passwords").
 * Task 11 (2026-11-25): English category names in nameEN, old keys renamed in place.
 *
 * The values below are test-only strings for the throwaway CI database.
 */

const path = require('path');
const { execFile } = require('child_process');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { prisma, truncateAll } = require('../support/fixtures');

jest.setTimeout(60000);

const API_DIR = path.join(__dirname, '..', '..', 'apps', 'api');
const TSX = path.join(API_DIR, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');

const TEST_SEED_PASSWORD = 'seed-test-password-not-real';
const TEST_ADMIN_PASSWORD = 'admin-test-password-not-real';

/** Runs the seed with the test environment plus `extra`; resolves { code, output }. */
function runSeed(extra = {}) {
  const base = { ...process.env };
  for (const name of ['SEED_MODE', 'SEED_PASSWORD', 'ADMIN_USERNAME', 'ADMIN_PASSWORD']) delete base[name];
  return new Promise((resolve) => {
    execFile(TSX, ['prisma/seed.ts'], { cwd: API_DIR, env: { ...base, ...extra } }, (err, stdout, stderr) => {
      resolve({ code: err ? err.code || 1 : 0, output: `${stdout}${stderr}` });
    });
  });
}

let app;
beforeEach(async () => {
  app = createApp();
  // Start from an empty database, so each test sees only what the seed wrote.
  await truncateAll();
});

const loginStatus = async (username, password) =>
  (await request(app).post('/auth/login').send({ username, password })).status;

describe('Seed: demo mode', () => {
  test('US-AUTH-01: without SEED_PASSWORD the demo accounts get the fixed local/CI passwords', async () => {
    const run = await runSeed();
    expect(run).toMatchObject({ code: 0 });

    expect(await prisma.user.count()).toBe(5);
    expect(await prisma.category.count()).toBe(3);
    expect(await prisma.room.count()).toBe(2);
    expect(await loginStatus('admin1', 'pw-admin')).toBe(200);
    expect(await loginStatus('hkA', 'pw-hkA')).toBe(200);
  });

  test('US-AUTH-05: with SEED_PASSWORD every demo account uses it and the fixed passwords stop working', async () => {
    const run = await runSeed({ SEED_PASSWORD: TEST_SEED_PASSWORD });
    expect(run).toMatchObject({ code: 0 });
    expect(run.output).not.toContain(TEST_SEED_PASSWORD);

    for (const [username, fixed] of [['admin1', 'pw-admin'], ['mgr1', 'pw-mgr'], ['hkA', 'pw-hkA'], ['hkB', 'pw-hkB'], ['techA', 'pw-techA']]) {
      expect({ username, ok: await loginStatus(username, TEST_SEED_PASSWORD) }).toEqual({ username, ok: 200 });
      expect({ username, fixed: await loginStatus(username, fixed) }).toEqual({ username, fixed: 401 });
    }
  });

  test('US-AUTH-05: a SEED_PASSWORD shorter than 12 characters is refused before anything is written', async () => {
    const run = await runSeed({ SEED_PASSWORD: 'short' });
    expect(run.code).not.toBe(0);
    expect(run.output).toContain('SEED_PASSWORD must have at least 12 characters');
    expect(await prisma.department.count()).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });

  test('US-CICD-05 s5.2, US-AUTH-05: the fixed passwords are refused on a database that is not local', async () => {
    // The check runs before the first query, so this address is never contacted.
    const run = await runSeed({ DATABASE_URL: 'postgresql://user:pw@staging-db.qrest.test:5432/qrest' });
    expect(run.code).not.toBe(0);
    expect(run.output).toContain('SEED_PASSWORD is required');
    expect(await prisma.user.count()).toBe(0);
  });
});

describe('Seed: category names (task 11)', () => {
  // Nehir's finding (REPORT 9.3): nameEN held the code keys, and the page showed them.
  test('US-I18N-02 2.2: the demo categories get English names in nameEN, Turkish names in nameTR', async () => {
    expect(await runSeed()).toMatchObject({ code: 0 });

    const categories = await prisma.category.findMany({ select: { nameEN: true, nameTR: true }, orderBy: { nameEN: 'asc' } });
    expect(categories).toEqual([
      { nameEN: 'Housekeeping', nameTR: 'Kat Hizmetleri' },
      { nameEN: 'Room service', nameTR: 'Oda Servisi' },
      { nameEN: 'Technical', nameTR: 'Teknik Servis' },
    ]);
  });

  test('US-ADMIN-03: a database seeded with the old keys is renamed in place: same ids, no second category', async () => {
    // A database as the earlier seed left it (staging): categories named by key, with a request.
    const dept = await prisma.department.create({ data: { name: 'housekeeping' } });
    const old = await prisma.category.create({
      data: { nameTR: 'Kat Hizmetleri', nameEN: 'housekeeping', slaTargetMinutes: 30, departmentId: dept.id },
    });
    const room = await prisma.room.create({ data: { roomNumber: '101' } });
    const req = await prisma.request.create({
      data: { roomId: room.id, categoryId: old.id, description: 'Towels', status: 'CREATED', priority: 'NORMAL', slaTargetMinutes: 30, triageSource: 'NONE' },
    });

    expect(await runSeed()).toMatchObject({ code: 0 });
    expect(await runSeed()).toMatchObject({ code: 0 });

    expect(await prisma.category.count()).toBe(3);
    const renamed = await prisma.category.findUnique({ where: { id: old.id } });
    expect(renamed.nameEN).toBe('Housekeeping');
    expect((await prisma.request.findUnique({ where: { id: req.id } })).categoryId).toBe(old.id);
  });
});

describe('Seed: production mode', () => {
  const production = { SEED_MODE: 'production', ADMIN_USERNAME: 'owner', ADMIN_PASSWORD: TEST_ADMIN_PASSWORD };

  test('US-ADMIN-05: no demo data, only the departments and one admin from ADMIN_USERNAME / ADMIN_PASSWORD', async () => {
    const run = await runSeed(production);
    expect(run).toMatchObject({ code: 0 });
    expect(run.output).not.toContain(TEST_ADMIN_PASSWORD);

    expect(await prisma.department.count()).toBe(3);
    expect(await prisma.category.count()).toBe(0);
    expect(await prisma.room.count()).toBe(0);
    const users = await prisma.user.findMany({ select: { username: true, role: true, departmentId: true } });
    expect(users).toEqual([{ username: 'owner', role: 'ADMIN', departmentId: null }]);
    expect(await loginStatus('owner', TEST_ADMIN_PASSWORD)).toBe(200);
    expect(await loginStatus('admin1', 'pw-admin')).toBe(401);
  });

  test('US-ADMIN-02: a second run leaves the existing admin and its password unchanged', async () => {
    expect(await runSeed(production)).toMatchObject({ code: 0 });
    const second = await runSeed({ ...production, ADMIN_PASSWORD: 'another-test-password-x' });
    expect(second).toMatchObject({ code: 0 });

    expect(await prisma.user.count()).toBe(1);
    expect(await loginStatus('owner', TEST_ADMIN_PASSWORD)).toBe(200);
    expect(await loginStatus('owner', 'another-test-password-x')).toBe(401);
  });

  test('US-CICD-05 s5.2: production mode without ADMIN_PASSWORD is refused before anything is written', async () => {
    const run = await runSeed({ SEED_MODE: 'production', ADMIN_USERNAME: 'owner' });
    expect(run.code).not.toBe(0);
    expect(run.output).toContain('ADMIN_PASSWORD is required');
    expect(await prisma.department.count()).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });
});
