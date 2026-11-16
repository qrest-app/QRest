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
