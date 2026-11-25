import { randomBytes } from 'crypto';

/**
 * Settings read from the environment (US-CICD-05, components.md section 4).
 *
 * In production a missing secret stops the start-up with an error that names it
 * (US-CICD-05 scenario 5.2), so a wrongly configured version never serves a
 * request. Outside production the settings may be missing: a developer can start
 * the API without a database, and /health then reports the database as down.
 */
export const REQUIRED_IN_PRODUCTION = [
  'QR_SECRET',
  'JWT_SECRET',
  'DATABASE_URL',
  // Photo bucket (components.md 4, "S3 settings"). Production must not fall back
  // to the local disk: the disk of a hosted container is lost on every deployment.
  'S3_ENDPOINT',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
  'S3_BUCKET',
  // Address of the guest interface inside every QR code (D-ADMIN-4).
  'PUBLIC_GUEST_BASE_URL',
] as const;

export function assertProductionSettings(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return;
  const missing = REQUIRED_IN_PRODUCTION.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing required setting(s) in production: ${missing.join(', ')}`);
  }
  // A printed QR code cannot be fixed later, so a wrong address must stop the start.
  if (!env.PUBLIC_GUEST_BASE_URL!.startsWith('https://')) {
    throw new Error('PUBLIC_GUEST_BASE_URL must start with https:// in production');
  }
}

const devSecrets = new Map<string, string>();

/**
 * Reads a signing key from the environment.
 *
 * In production assertProductionSettings has already stopped the start-up when
 * the key is missing. Outside production a missing key is replaced by a random
 * one for the life of the process: tokens then stop working after a restart,
 * which is harmless in development, and no fixed fallback key exists in the code
 * that someone could copy into a real deployment.
 */
function secret(name: (typeof REQUIRED_IN_PRODUCTION)[number], env: NodeJS.ProcessEnv): string {
  const value = env[name];
  if (value) return value;
  if (!devSecrets.has(name)) devSecrets.set(name, randomBytes(32).toString('base64url'));
  return devSecrets.get(name)!;
}

/** Key that signs and checks the access and refresh tokens (components.md 4). */
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  return secret('JWT_SECRET', env);
}

/** Key that signs and checks the room QR tokens (US-QR-04: it never leaves the API). */
export function qrSecret(env: NodeJS.ProcessEnv = process.env): string {
  return secret('QR_SECRET', env);
}

export interface S3Settings {
  /** Address of the S3-compatible service, for example https://t3.storage.dev (Tigris). */
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

/**
 * The photo bucket settings, or null when none of them is set (local work and tests
 * then store photos on the local disk, see StorageModule). Some but not all of
 * them set is a configuration mistake and stops the start-up.
 *
 * Provider-neutral names: any S3-compatible service works with the same code; the
 * deployment uses Tigris (decision of Güney, 2026-11-23, CLAUDE.md section 1).
 */
export function s3Settings(env: NodeJS.ProcessEnv = process.env): S3Settings | null {
  const names = ['S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET'] as const;
  const missing = names.filter((name) => !env[name]);
  if (missing.length === names.length) return null;
  if (missing.length > 0) throw new Error(`Incomplete S3 settings, missing: ${missing.join(', ')}`);
  return {
    endpoint: env.S3_ENDPOINT!,
    accessKeyId: env.S3_ACCESS_KEY_ID!,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    bucket: env.S3_BUCKET!,
  };
}

/** Address of the guest interface outside production: the Vite dev server of apps/web. */
const DEV_GUEST_BASE_URL = 'http://localhost:5173';

/**
 * Base address of the guest interface, without a trailing slash; a QR code holds
 * `<base>/g/<qrToken>` (D-ADMIN-4). It comes only from the environment, never
 * from a request header, so a caller cannot make the API print a QR code that
 * points somewhere else.
 */
export function publicGuestBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return (env.PUBLIC_GUEST_BASE_URL || DEV_GUEST_BASE_URL).replace(/\/+$/, '');
}

/**
 * The one browser origin that may call the API from another origin (CORS).
 *
 * The web app (guest, staff, manager and admin screens) is one SPA served from
 * a Render static site, a different origin from the API service (deployment.puml),
 * and from the Vite dev server (port 5173) in local work. The guest link in every
 * QR code points at that same SPA, so its origin is the origin of
 * PUBLIC_GUEST_BASE_URL: one setting per environment, no second list to keep in
 * step with it.
 */
export function webOrigin(env: NodeJS.ProcessEnv = process.env): string {
  return new URL(publicGuestBaseUrl(env)).origin;
}

/**
 * Time zone of the hotel, an IANA name such as "Europe/Istanbul". Dashboard days
 * and hours are counted in it, never in the server's zone (D-DASH-3, US-DASH-02 2.2).
 * Default Europe/Istanbul: the hotel of this project is in Turkey. An unknown name
 * stops the start-up instead of silently counting in the wrong zone.
 */
export function hotelTimeZone(env: NodeJS.ProcessEnv = process.env): string {
  const zone = env.HOTEL_TIME_ZONE || 'Europe/Istanbul';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    throw new Error(`HOTEL_TIME_ZONE is not a known time zone: ${zone}`);
  }
  return zone;
}
