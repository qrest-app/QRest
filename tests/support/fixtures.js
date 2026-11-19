'use strict';

/**
 * Prisma-backed test fixtures for the QRest acceptance suite.
 *
 * Contract fixed by Güney (step 2, Part 2). The fixtures write DIRECTLY to the
 * database through Prisma, never through the API, so a test's setup never
 * depends on the feature it is testing. Names and ids come from the design:
 * schema.prisma (models/fields), apps/api/prisma/seed.ts (seed data).
 *
 * Isolation: a shared setup file (tests/support/setup-db.js) calls
 * resetDatabase() before each test file, and the suite runs with --runInBand,
 * so files do not interleave on the one shared database.
 *
 * The id getters (categoryId/userId/roomId/departmentId) are synchronous and
 * valid after resetDatabase() has run for the current file; they read an
 * in-memory cache that resetDatabase() refreshes (seed rows use uuid ids that
 * change on every reseed).
 *
 * This module mirrors the seed data of apps/api/prisma/seed.ts. Keep the two in
 * sync; seed.ts stays the source of truth for the shape of the seed.
 */

const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');

const prisma = new PrismaClient();

// --- seed data (mirror of apps/api/prisma/seed.ts) --------------------------

const DEPARTMENTS = ['housekeeping', 'technical', 'roomService'];

const ACCOUNTS = [
  { username: 'admin1', password: 'pw-admin', role: 'ADMIN', department: null },
  { username: 'mgr1', password: 'pw-mgr', role: 'MANAGER', department: null },
  { username: 'hkA', password: 'pw-hkA', role: 'STAFF', department: 'housekeeping' },
  { username: 'hkB', password: 'pw-hkB', role: 'STAFF', department: 'housekeeping' },
  { username: 'techA', password: 'pw-techA', role: 'STAFF', department: 'technical' },
];

const CATEGORIES = [
  { nameTR: 'Kat Hizmetleri', nameEN: 'housekeeping', slaTargetMinutes: 30, department: 'housekeeping' },
  { nameTR: 'Teknik Servis', nameEN: 'technical', slaTargetMinutes: 30, department: 'technical' },
  { nameTR: 'Oda Servisi', nameEN: 'roomService', slaTargetMinutes: 45, department: 'roomService' },
];

const ROOMS = ['101', '102'];

// Tables in a safe TRUNCATE order (CASCADE covers FKs; listed for clarity).
const ALL_TABLES = [
  'RequestHistory', 'Rating', 'RefreshToken', 'Request', 'Category', 'Room', 'User', 'Department',
];

// --- caches -----------------------------------------------------------------

// Argon2 hashing is slow; cache the hash of each seed password across reseeds.
const hashCache = new Map();
async function passwordHashFor(password) {
  if (!hashCache.has(password)) {
    hashCache.set(password, await argon2.hash(password, { type: argon2.argon2id }));
  }
  return hashCache.get(password);
}

// Seeded ids, refreshed on every resetDatabase().
const ids = { department: {}, user: {}, category: {}, room: {} };

function must(value, what) {
  if (value === undefined || value === null) {
    throw new Error(`fixtures: no seeded id for ${what}; call resetDatabase() first`);
  }
  return value;
}

// --- public: id getters -----------------------------------------------------

function departmentId(name) { return must(ids.department[name], `department "${name}"`); }
function userId(username) { return must(ids.user[username], `user "${username}"`); }
function categoryId(nameEN) { return must(ids.category[nameEN], `category "${nameEN}"`); }
function roomId(roomNumber) { return must(ids.room[String(roomNumber)], `room "${roomNumber}"`); }

// --- public: reset + seed ---------------------------------------------------

/**
 * Refuse to wipe anything that is not clearly a disposable test database.
 * `resetDatabase()` TRUNCATEs every table, so running `pnpm test` with a
 * staging/production DATABASE_URL in the shell would empty it with no prompt.
 * Allowed only when: NODE_ENV is not "production", AND the host is
 * localhost/127.0.0.1 (CI's postgres service), OR ALLOW_DB_RESET=1 is set.
 */
function assertTestDatabase() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('fixtures: refusing to reset the database with NODE_ENV=production');
  }
  if (process.env.ALLOW_DB_RESET === '1') return;

  const url = process.env.DATABASE_URL || '';
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error('fixtures: DATABASE_URL is missing or unparseable; refusing to reset');
  }
  const local = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!local) {
    throw new Error(
      `fixtures: refusing to TRUNCATE a non-local database (host "${host}"). ` +
      'Point DATABASE_URL at a local/CI test database, or set ALLOW_DB_RESET=1 to override.',
    );
  }
}

async function truncateAll() {
  assertTestDatabase();
  const list = ALL_TABLES.map((t) => `"${t}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE;`);
}

/** Truncate every table and recreate the seed. Refreshes the id cache. */
async function resetDatabase() {
  assertTestDatabase();
  await truncateAll();
  ids.department = {}; ids.user = {}; ids.category = {}; ids.room = {};

  for (const name of DEPARTMENTS) {
    const d = await prisma.department.create({ data: { name } });
    ids.department[name] = d.id;
  }
  for (const a of ACCOUNTS) {
    const u = await prisma.user.create({
      data: {
        username: a.username,
        passwordHash: await passwordHashFor(a.password),
        role: a.role,
        departmentId: a.department ? ids.department[a.department] : null,
        isActive: true,
      },
    });
    ids.user[a.username] = u.id;
  }
  for (const c of CATEGORIES) {
    const cat = await prisma.category.create({
      data: {
        nameTR: c.nameTR,
        nameEN: c.nameEN,
        slaTargetMinutes: c.slaTargetMinutes,
        isActive: true,
        departmentId: ids.department[c.department],
      },
    });
    ids.category[c.nameEN] = cat.id;
  }
  for (const roomNumber of ROOMS) {
    const r = await prisma.room.create({ data: { roomNumber, isActive: true } });
    ids.room[roomNumber] = r.id;
  }
}

// --- public: createRequest --------------------------------------------------

const MIN = 60 * 1000;

/**
 * Insert one Request plus the RequestHistory records that bring it to `status`,
 * and return the created Request row. Each status timestamp column and its
 * history record share one clock value.
 *
 * Contract params (Güney): roomNumber, category, status, assignee, priority,
 * createdAt. Optional timing params (used by the dashboard variants) let a
 * caller fix the response/resolution gaps and the rating.
 */
async function createRequest({
  roomNumber = '101',
  category = 'housekeeping',
  status = 'CREATED',
  assignee = null,
  priority = 'NORMAL',
  createdAt,
  description = 'fixture request',
  // optional, for metric variants:
  firstResponseMinutes = 2,
  resolutionMinutes = 10,
  ratingScore = 5,
  suggestedCategory = null,
  suggestedStaff = null,
  suggestedPriority = null,
  triageSource = 'NONE',
  slaAlertedAt,
} = {}) {
  const cat = CATEGORIES.find((c) => c.nameEN === category);
  const created = createdAt ? new Date(createdAt) : new Date();
  const assignedStaffId = assignee ? userId(assignee) : null;

  const reached = (s) => STATUS_ORDER.indexOf(status) >= STATUS_ORDER.indexOf(s);

  // clock values per transition
  const firstAssignedAt = reached('ASSIGNED') ? new Date(created.getTime() + firstResponseMinutes * MIN) : null;
  const startedAt = reached('IN_PROGRESS') ? new Date(created.getTime() + (firstResponseMinutes + 1) * MIN) : null;
  const completedAt = reached('DONE') ? new Date(created.getTime() + resolutionMinutes * MIN) : null;
  const ratedAt = reached('RATED') ? new Date(created.getTime() + (resolutionMinutes + 1) * MIN) : null;
  const cancelledAt = status === 'CANCELLED' ? new Date(created.getTime() + 1 * MIN) : null;

  const req = await prisma.request.create({
    data: {
      roomId: roomId(roomNumber),
      categoryId: categoryId(category),
      assignedStaffId,
      description,
      status,
      priority,
      slaTargetMinutes: cat ? cat.slaTargetMinutes : 30,
      createdAt: created,
      firstAssignedAt,
      startedAt,
      completedAt,
      cancelledAt,
      slaAlertedAt: slaAlertedAt ? new Date(slaAlertedAt) : null,
      suggestedCategoryId: suggestedCategory ? categoryId(suggestedCategory) : null,
      suggestedStaffId: suggestedStaff ? userId(suggestedStaff) : null,
      suggestedPriority,
      triageSource,
    },
  });

  // history: one record per transition that happened, same clock as the column
  const history = [];
  history.push({ oldStatus: null, newStatus: 'CREATED', actorType: 'GUEST', createdAt: created });
  if (status === 'CANCELLED') {
    history.push({ oldStatus: 'CREATED', newStatus: 'CANCELLED', actorType: 'MANAGER', createdAt: cancelledAt });
  } else {
    if (reached('ASSIGNED')) {
      history.push({
        oldStatus: 'CREATED', newStatus: 'ASSIGNED', actorType: 'STAFF',
        actorUserId: assignedStaffId, newAssignedStaffId: assignedStaffId, createdAt: firstAssignedAt,
      });
    }
    if (reached('IN_PROGRESS')) {
      history.push({
        oldStatus: 'ASSIGNED', newStatus: 'IN_PROGRESS', actorType: 'STAFF',
        actorUserId: assignedStaffId, createdAt: startedAt,
      });
    }
    if (reached('DONE')) {
      history.push({
        oldStatus: 'IN_PROGRESS', newStatus: 'DONE', actorType: 'STAFF',
        actorUserId: assignedStaffId, createdAt: completedAt,
      });
    }
    if (reached('RATED')) {
      history.push({ oldStatus: 'DONE', newStatus: 'RATED', actorType: 'GUEST', createdAt: ratedAt });
    }
  }
  await prisma.requestHistory.createMany({
    data: history.map((h) => ({ requestId: req.id, ...h })),
  });

  if (status === 'RATED') {
    await prisma.rating.create({ data: { requestId: req.id, score: ratingScore, createdAt: ratedAt } });
  }

  return req;
}

const STATUS_ORDER = ['CREATED', 'ASSIGNED', 'IN_PROGRESS', 'DONE', 'RATED'];

/**
 * Insert a Room not in the seed and cache its id (for destructive tests that
 * must use their own room, e.g. US-ADMIN-01 1.3). Returns the row.
 */
async function createRoom(roomNumber, { isActive = true } = {}) {
  const r = await prisma.room.create({ data: { roomNumber: String(roomNumber), isActive } });
  ids.room[String(roomNumber)] = r.id;
  return r;
}

/**
 * Insert a User not in the seed and cache its id (for destructive admin tests
 * that must act on their OWN account, e.g. US-ADMIN-02 2.4). Returns the row.
 * The caller keeps the plaintext `password` it passed in, to log in with.
 */
async function createStaff(username, { role = 'STAFF', department = 'housekeeping', password = 'pw-temp', isActive = true } = {}) {
  const u = await prisma.user.create({
    data: {
      username,
      passwordHash: await passwordHashFor(password),
      role,
      departmentId: department ? departmentId(department) : null,
      isActive,
    },
  });
  ids.user[username] = u.id;
  return u;
}

// --- public: seedVariant (dashboard etc.) -----------------------------------
// Each named data set a US-DASH-* / US-AI-02 / US-ADMIN-01 test needs. The
// shared setup resets the database before each test, so seedVariant only ADDS
// rows on top of the fresh seed. Dashboard metrics use the period
// 2026-10-01..2026-10-07; variants with no from/to use recent dates (default
// "last 7 days"). Numbers match the assertions in each test.

// a UTC instant on a given October 2026 day/hour
function oct(day, hour = 10) { return new Date(Date.UTC(2026, 9, day, hour, 0, 0)); }
// an instant `daysAgo` before now (for default last-7-days variants)
function recent(daysAgo = 1) { return new Date(Date.now() - daysAgo * 24 * 60 * MIN); }

async function buildReleasedThenFinished() {
  // claimed by A, released, then claimed and finished by B (US-DASH-04 4.2)
  const created = recent(1);
  const at = (m) => new Date(created.getTime() + m * MIN);
  const req = await prisma.request.create({
    data: {
      roomId: roomId('101'), categoryId: categoryId('housekeeping'),
      assignedStaffId: userId('hkB'), description: 'released then finished',
      status: 'DONE', priority: 'NORMAL', slaTargetMinutes: 30, triageSource: 'NONE',
      createdAt: created, firstAssignedAt: at(2), startedAt: at(3), completedAt: at(10),
    },
  });
  const h = (o) => ({ requestId: req.id, ...o });
  await prisma.requestHistory.createMany({
    data: [
      h({ oldStatus: null, newStatus: 'CREATED', actorType: 'GUEST', createdAt: created }),
      h({ oldStatus: 'CREATED', newStatus: 'ASSIGNED', actorType: 'STAFF', actorUserId: userId('hkA'), newAssignedStaffId: userId('hkA'), createdAt: at(1) }),
      h({ oldStatus: 'ASSIGNED', newStatus: 'CREATED', actorType: 'STAFF', actorUserId: userId('hkA'), oldAssignedStaffId: userId('hkA'), createdAt: at(1.5) }),
      h({ oldStatus: 'CREATED', newStatus: 'ASSIGNED', actorType: 'STAFF', actorUserId: userId('hkB'), newAssignedStaffId: userId('hkB'), createdAt: at(2) }),
      h({ oldStatus: 'ASSIGNED', newStatus: 'IN_PROGRESS', actorType: 'STAFF', actorUserId: userId('hkB'), createdAt: at(3) }),
      h({ oldStatus: 'IN_PROGRESS', newStatus: 'DONE', actorType: 'STAFF', actorUserId: userId('hkB'), createdAt: at(10) }),
    ],
  });
  return req;
}

async function seedVariant(name) {
  switch (name) {
    case 'frt-4-res-20': // US-DASH-01 1.1: avg FRT 4, resolution 20
      for (let i = 0; i < 3; i++) {
        await createRequest({ status: 'DONE', assignee: 'hkA', createdAt: oct(3, 10 + i), firstResponseMinutes: 4, resolutionMinutes: 20 });
      }
      break;
    case 'with-noise': // US-DASH-01 1.2: base + one open + one cancelled (averages unchanged)
      for (let i = 0; i < 3; i++) {
        await createRequest({ status: 'DONE', assignee: 'hkA', createdAt: oct(3, 10 + i), firstResponseMinutes: 4, resolutionMinutes: 20 });
      }
      await createRequest({ status: 'CREATED', createdAt: oct(4, 9) });
      await createRequest({ status: 'CANCELLED', createdAt: oct(4, 10) });
      break;
    case 'dist-5-3-2': // US-DASH-02 2.1
      for (let i = 0; i < 5; i++) await createRequest({ category: 'housekeeping', createdAt: oct(2, 8 + i) });
      for (let i = 0; i < 3; i++) await createRequest({ category: 'technical', roomNumber: '102', createdAt: oct(3, 8 + i) });
      for (let i = 0; i < 2; i++) await createRequest({ category: 'roomService', createdAt: oct(4, 8 + i) });
      break;
    case 'one-at-2330': // US-DASH-02 2.2: created 23:30 hotel time (Istanbul, +03:00) -> hour 23
      await createRequest({ createdAt: '2026-10-03T23:30:00+03:00' });
      break;
    case 'ratings-5-4-3': // US-DASH-03 3.1: avg 4.0 from 3
      for (const score of [5, 4, 3]) await createRequest({ status: 'RATED', assignee: 'hkA', ratingScore: score, createdAt: recent(1) });
      break;
    case 'no-ratings': // US-DASH-03 3.2: completed but unrated -> "no data"
      await createRequest({ status: 'DONE', assignee: 'hkA', createdAt: recent(1) });
      await createRequest({ status: 'DONE', assignee: 'hkA', createdAt: recent(2) });
      break;
    case 'a4-b1': // US-DASH-04 4.1: A completed 4, B completed 1
      for (let i = 0; i < 4; i++) await createRequest({ status: 'RATED', assignee: 'hkA', ratingScore: 5, createdAt: recent(1) });
      await createRequest({ status: 'RATED', assignee: 'hkB', ratingScore: 4, createdAt: recent(1) });
      break;
    case 'released-A-finished-B': // US-DASH-04 4.2
      await buildReleasedThenFinished();
      break;
    case 'breach-2-of-10': // US-DASH-05 5.1: 2 of 10 breached (resolution past the 30-min target)
      for (let i = 0; i < 2; i++) await createRequest({ status: 'DONE', assignee: 'hkA', resolutionMinutes: 40, createdAt: recent(1) });
      for (let i = 0; i < 8; i++) await createRequest({ status: 'DONE', assignee: 'hkA', resolutionMinutes: 10, createdAt: recent(1) });
      break;
    case 'oct-1-2-3': // US-DASH-06 6.1: one request each on Oct 1, 2, 3
      await createRequest({ createdAt: oct(1, 10) });
      await createRequest({ createdAt: oct(2, 10) });
      await createRequest({ createdAt: oct(3, 10) });
      break;
    case 'combo': // US-DASH-06 6.2: exactly one matches category technical AND staff hkA
      await createRequest({ category: 'technical', assignee: 'hkA', roomNumber: '102', createdAt: oct(3, 10) });
      await createRequest({ category: 'technical', assignee: 'techA', roomNumber: '102', createdAt: oct(3, 11) });
      await createRequest({ category: 'housekeeping', assignee: 'hkA', createdAt: oct(3, 12) });
      break;
    case 'empty': // US-DASH-06 6.3: no requests in the period
      break;
    case 'mixed-priorities': // US-AI-02 2.1: a department queue with HIGH/NORMAL/LOW
      await createRequest({ category: 'housekeeping', priority: 'LOW', createdAt: recent(1) });
      await createRequest({ category: 'housekeeping', priority: 'HIGH', createdAt: recent(1) });
      await createRequest({ category: 'housekeeping', priority: 'NORMAL', createdAt: recent(1) });
      break;
    case 'room101-had-requests': // US-ADMIN-01 1.3: room 101 has past requests
      await createRequest({ roomNumber: '101', status: 'DONE', assignee: 'hkA', createdAt: recent(1) });
      await createRequest({ roomNumber: '101', status: 'RATED', assignee: 'hkA', ratingScore: 5, createdAt: recent(2) });
      break;
    default:
      throw new Error(`fixtures.seedVariant: unknown variant "${name}"`);
  }
}

async function disconnect() { await prisma.$disconnect(); }

module.exports = {
  prisma,
  resetDatabase,
  truncateAll,
  departmentId,
  userId,
  categoryId,
  roomId,
  createRoom,
  createStaff,
  createRequest,
  seedVariant,
  disconnect,
};
