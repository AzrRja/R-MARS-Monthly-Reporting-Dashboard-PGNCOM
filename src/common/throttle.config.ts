/**
 * Environment-driven throttler configuration.
 *
 * Defaults are byte-for-byte the values that were previously hardcoded, so the
 * security posture is unchanged unless an operator explicitly overrides them.
 * Every value is validated: non-integer / non-positive / non-finite input fails
 * fast at boot instead of silently becoming NaN.
 */

function readPositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const trimmed = raw.trim();
  if (trimmed === '') {
    throw new Error(`Invalid ${name}: value is empty. Expected a positive integer (default ${fallback}).`);
  }
  if (!/^[0-9]+$/.test(trimmed)) {
    throw new Error(`Invalid ${name}: "${trimmed}" is not a positive integer. Expected digits only (default ${fallback}).`);
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid ${name}: "${trimmed}" must be a finite integer greater than 0 (default ${fallback}).`);
  }
  if (value > Number.MAX_SAFE_INTEGER) {
    throw new Error(`Invalid ${name}: "${trimmed}" exceeds MAX_SAFE_INTEGER.`);
  }
  return value;
}

/** Global ThrottlerModule window (ms). Default 60000. */
export const THROTTLE_TTL = readPositiveIntEnv('THROTTLE_TTL', 60000);

/** Global per-IP request budget per window. Default 100. */
export const THROTTLE_GLOBAL_LIMIT = readPositiveIntEnv('THROTTLE_GLOBAL_LIMIT', 100);

/** POST /auth/login. Default 10. */
export const THROTTLE_LOGIN_LIMIT = readPositiveIntEnv('THROTTLE_LOGIN_LIMIT', 10);

/** POST /reports/:id/generate (workflow + generator). Default 10. */
export const THROTTLE_GENERATE_LIMIT = readPositiveIntEnv('THROTTLE_GENERATE_LIMIT', 10);

/** POST /reports/:id/validate. Default 20. */
export const THROTTLE_VALIDATE_LIMIT = readPositiveIntEnv('THROTTLE_VALIDATE_LIMIT', 20);

/** Conflict resolution endpoints on ImportsController. Default 30. */
export const THROTTLE_IMPORT_LIMIT = readPositiveIntEnv('THROTTLE_IMPORT_LIMIT', 30);
