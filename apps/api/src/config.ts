import { randomBytes } from 'crypto';

/**
 * Settings read from the environment (US-CICD-05, components.md section 4).
 *
 * In production a missing secret stops the start-up with an error that names it
 * (US-CICD-05 scenario 5.2), so a wrongly configured version never serves a
 * request. Outside production the settings may be missing: a developer can start
 * the API without a database, and /health then reports the database as down.
 */
export const REQUIRED_IN_PRODUCTION = ['QR_SECRET', 'JWT_SECRET', 'DATABASE_URL'] as const;

export function assertProductionSettings(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return;
  const missing = REQUIRED_IN_PRODUCTION.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing required setting(s) in production: ${missing.join(', ')}`);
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
