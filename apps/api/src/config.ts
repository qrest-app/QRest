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

let devJwtSecret: string | undefined;

/**
 * Key that signs and checks the access and refresh tokens (components.md 4).
 *
 * In production assertProductionSettings has already stopped the start-up when
 * JWT_SECRET is missing. Outside production a missing key is replaced by a random
 * one for the life of the process: tokens then stop working after a restart,
 * which is harmless in development, and no fixed fallback key exists in the code
 * that someone could copy into a real deployment.
 */
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  devJwtSecret ??= randomBytes(32).toString('base64url');
  return devJwtSecret;
}
