import { PrismaClient, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { seedBulkRequests, type BulkCategory } from './seed-requests';

/*
 * Seed of QRest (WBS 5.2, owner Zeynep).
 *
 * Every value comes from the environment, so the same file runs unchanged on a
 * laptop, in CI, on staging and on production (decision of Güney, 2026-11-23,
 * CLAUDE.md section 1):
 *
 *   SEED_MODE=demo (default)  departments, categories, rooms 101 and 102 and the
 *                             five demo accounts (admin1, mgr1, hkA, hkB, techA).
 *     SEED_PASSWORD unset     the fixed passwords pw-admin, pw-mgr, ... that the
 *                             tests and CI use. Allowed only on a local database.
 *     SEED_PASSWORD set       this password for every demo account (staging).
 *     SEED_REQUESTS=<n>       also n finished requests with their history, for the
 *                             dashboard at scale (D-DASH-4; seed-requests.ts).
 *
 *   SEED_MODE=production      no demo data: the departments (no route creates them)
 *                             and one admin account from ADMIN_USERNAME and
 *                             ADMIN_PASSWORD. Rooms, categories and staff are
 *                             created by that admin through the admin screens.
 *
 * No password is ever printed. The secrets live in the hosting secrets; the names
 * are listed in apps/api/.env.example.
 */

const prisma = new PrismaClient();

/** Shortest SEED_PASSWORD / ADMIN_PASSWORD accepted: these accounts are on the internet. */
const MIN_SECRET_PASSWORD_LENGTH = 12;

const DEPARTMENTS = ['housekeeping', 'technical', 'roomService'] as const;
type DepartmentName = (typeof DEPARTMENTS)[number];

/** Demo accounts with their fixed local/CI passwords (mirrored in tests/support/fixtures.js). */
const DEMO_ACCOUNTS: { username: string; fixedPassword: string; role: UserRole; department: DepartmentName | null }[] = [
  { username: 'admin1', fixedPassword: 'pw-admin', role: UserRole.ADMIN, department: null },
  { username: 'mgr1', fixedPassword: 'pw-mgr', role: UserRole.MANAGER, department: null },
  { username: 'hkA', fixedPassword: 'pw-hkA', role: UserRole.STAFF, department: 'housekeeping' },
  { username: 'hkB', fixedPassword: 'pw-hkB', role: UserRole.STAFF, department: 'housekeeping' },
  { username: 'techA', fixedPassword: 'pw-techA', role: UserRole.STAFF, department: 'technical' },
];

/**
 * Demo categories. nameEN is the English name a guest and the staff read
 * (US-I18N-02 2.2), not a code key. `legacyNameEN` is the key the seed wrote
 * before (housekeeping, technical, roomService; Nehir's finding, REPORT 9.3): a
 * database seeded with it gets its category renamed in place, keeping its id and
 * its requests, instead of a second category (nameEN is unique ignoring case).
 */
const DEMO_CATEGORIES: {
  nameTR: string;
  nameEN: string;
  legacyNameEN: string;
  slaTargetMinutes: number;
  department: DepartmentName;
}[] = [
  { nameTR: 'Kat Hizmetleri', nameEN: 'Housekeeping', legacyNameEN: 'housekeeping', slaTargetMinutes: 30, department: 'housekeeping' },
  { nameTR: 'Teknik Servis', nameEN: 'Technical', legacyNameEN: 'technical', slaTargetMinutes: 30, department: 'technical' },
  { nameTR: 'Oda Servisi', nameEN: 'Room service', legacyNameEN: 'roomService', slaTargetMinutes: 45, department: 'roomService' },
];

const DEMO_ROOMS = ['101', '102'];

/** Largest SEED_REQUESTS accepted; D-DASH-4 is about 10,000. */
const MAX_SEED_REQUESTS = 100_000;

/** Staff who handle the generated requests of each category; the demo has no room-service staff. */
const BULK_STAFF: Record<DepartmentName, string[]> = {
  housekeeping: ['hkA', 'hkB'],
  technical: ['techA'],
  roomService: ['hkA', 'hkB'],
};

class SeedConfigError extends Error {}

/** An environment variable, with surrounding spaces removed; undefined when unset or empty. */
function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function requireStrongPassword(name: string, value: string | undefined): string {
  if (!value) throw new SeedConfigError(`${name} is required`);
  if (value.length < MIN_SECRET_PASSWORD_LENGTH) {
    throw new SeedConfigError(`${name} must have at least ${MIN_SECRET_PASSWORD_LENGTH} characters`);
  }
  return value;
}

/** True for a database on this machine (laptop, CI service container). */
function isLocalDatabase(): boolean {
  try {
    const host = new URL(process.env.DATABASE_URL ?? '').hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

async function seedDepartments(): Promise<Record<DepartmentName, string>> {
  const ids = {} as Record<DepartmentName, string>;
  for (const name of DEPARTMENTS) {
    const department = await prisma.department.upsert({ where: { name }, update: {}, create: { name } });
    ids[name] = department.id;
  }
  console.log(`${DEPARTMENTS.length} departments ready`);
  return ids;
}

type SeedConfig =
  | { mode: 'demo'; seedPassword: string | undefined; bulkRequests: number }
  | { mode: 'production'; adminUsername: string; adminPassword: string };

/** Reads and checks every setting before anything is written to the database. */
function readConfig(): SeedConfig {
  const mode = env('SEED_MODE') ?? 'demo';
  const bulkSetting = env('SEED_REQUESTS');
  if (mode === 'production') {
    if (bulkSetting) throw new SeedConfigError('SEED_REQUESTS is for the demo mode only');
    const adminUsername = env('ADMIN_USERNAME');
    if (!adminUsername) throw new SeedConfigError('ADMIN_USERNAME is required in production mode');
    return { mode, adminUsername, adminPassword: requireStrongPassword('ADMIN_PASSWORD', env('ADMIN_PASSWORD')) };
  }
  if (mode !== 'demo') throw new SeedConfigError(`SEED_MODE must be "demo" or "production", not "${mode}"`);

  const bulkRequests = bulkSetting === undefined ? 0 : Number(bulkSetting);
  if (!Number.isInteger(bulkRequests) || bulkRequests < 0 || bulkRequests > MAX_SEED_REQUESTS) {
    throw new SeedConfigError(`SEED_REQUESTS must be a whole number from 0 to ${MAX_SEED_REQUESTS}`);
  }

  const seedPassword = env('SEED_PASSWORD');
  if (seedPassword) return { mode, seedPassword: requireStrongPassword('SEED_PASSWORD', seedPassword), bulkRequests };
  if (!isLocalDatabase()) {
    // The fixed passwords are in the repository; on a database outside this machine
    // (staging) anyone could log in with them.
    throw new SeedConfigError(
      'SEED_PASSWORD is required for the demo seed on a database that is not local (the fixed passwords are public)',
    );
  }
  return { mode, seedPassword: undefined, bulkRequests };
}

async function seedDemo(
  departmentIds: Record<DepartmentName, string>,
  seedPassword: string | undefined,
  bulkRequests: number,
): Promise<void> {
  for (const account of DEMO_ACCOUNTS) {
    const passwordHash = await hashPassword(seedPassword ?? account.fixedPassword);
    const data = {
      passwordHash,
      role: account.role,
      departmentId: account.department ? departmentIds[account.department] : null,
      isActive: true,
    };
    await prisma.user.upsert({
      where: { username: account.username },
      update: data,
      create: { username: account.username, ...data },
    });
  }
  console.log(
    `${DEMO_ACCOUNTS.length} demo accounts ready (passwords: ${seedPassword ? 'SEED_PASSWORD' : 'fixed local/CI values'})`,
  );

  const categories: BulkCategory[] = [];
  for (const { department, legacyNameEN, ...category } of DEMO_CATEGORIES) {
    const data = { ...category, departmentId: departmentIds[department], isActive: true };
    // The English name or the old key, ignoring case, as the admin service compares nameEN.
    const existing = await prisma.category.findFirst({
      where: {
        OR: [
          { nameEN: { equals: category.nameEN, mode: 'insensitive' } },
          { nameEN: { equals: legacyNameEN, mode: 'insensitive' } },
        ],
      },
      orderBy: { id: 'asc' },
    });
    const saved = existing
      ? await prisma.category.update({ where: { id: existing.id }, data })
      : await prisma.category.create({ data });
    categories.push({ id: saved.id, slaTargetMinutes: saved.slaTargetMinutes, department });
  }
  console.log(`${DEMO_CATEGORIES.length} categories ready`);

  for (const roomNumber of DEMO_ROOMS) {
    await prisma.room.upsert({
      where: { roomNumber },
      update: { isActive: true },
      create: { roomNumber, isActive: true },
    });
  }
  console.log(`${DEMO_ROOMS.length} rooms ready`);

  if (bulkRequests > 0) {
    const [rooms, staff] = await Promise.all([
      prisma.room.findMany({ where: { roomNumber: { in: DEMO_ROOMS } }, select: { id: true } }),
      prisma.user.findMany({ where: { username: { in: Object.values(BULK_STAFF).flat() } }, select: { id: true, username: true } }),
    ]);
    const idOf = (username: string) => staff.find((u) => u.username === username)!.id;
    const staffByDepartment = Object.fromEntries(
      DEPARTMENTS.map((name) => [name, BULK_STAFF[name].map(idOf)]),
    ) as Record<DepartmentName, string[]>;
    await seedBulkRequests(prisma, bulkRequests, { roomIds: rooms.map((r) => r.id), categories, staffByDepartment });
  }
}

async function seedProduction(username: string, password: string): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    // Never overwrite an existing account: its password may have been changed
    // through the admin screens since the first run.
    console.log('Admin account exists; left unchanged');
    return;
  }
  await prisma.user.create({
    data: { username, passwordHash: await hashPassword(password), role: UserRole.ADMIN, departmentId: null, isActive: true },
  });
  console.log('Admin account created');
}

async function main(): Promise<void> {
  const config = readConfig();
  console.log(`QRest seed started (mode: ${config.mode})`);

  const departmentIds = await seedDepartments();
  if (config.mode === 'production') {
    await seedProduction(config.adminUsername, config.adminPassword);
  } else {
    await seedDemo(departmentIds, config.seedPassword, config.bulkRequests);
  }
  console.log('QRest seed completed');
}

main()
  .catch((error: unknown) => {
    // A configuration error is the operator's to fix: print the message, not a stack.
    console.error(error instanceof SeedConfigError ? `Seed refused: ${error.message}` : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
