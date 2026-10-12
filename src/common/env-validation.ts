/**
 * Production environment fail-fast validation.
 *
 * Runs only when NODE_ENV === 'production'. Development and test behavior is
 * unchanged: this module performs no work unless explicitly invoked in
 * production mode.
 *
 * Design goals:
 * - deterministic and dependency-free (pure function over an env map) so it is
 *   trivial to unit-test without touching real process state;
 * - never prints, echoes, or embeds secret values (JWT_SECRET, DATABASE_URL
 *   userinfo) in thrown messages;
 * - a clear, actionable message per variable; the first failure aborts startup.
 *
 * It validates *shape and presence*, not connectivity: a well-formed
 * DATABASE_URL or GOTENBERG_URL does NOT prove the target is reachable.
 */

/** Values that must never be accepted as real production configuration. */
const PLACEHOLDER_JWT_SECRETS = new Set([
  'change-me-in-production-use-strong-secret',
  'dev-jwt-secret-not-for-production-please-set-JWT_SECRET',
]);

/** Placeholder shapes used in examples: <...> or the literal word "changeme". */
function looksLikePlaceholder(value: string): boolean {
  const v = value.trim();
  if (v === '') return true;
  if (/<[^>]*>/.test(v)) return true;
  if (/^(change[_-]?me|your[_-]?|replace[_-]?me|xxx+|todo)/i.test(v)) return true;
  return false;
}

/** Obvious default/example credentials that must not reach production. */
function isWeakCredential(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'user' || v === 'password' || v === 'pass' || v === 'changeme' || v === 'postgres';
}

export class EnvValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvValidationError';
  }
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const raw = env[name];
  if (raw === undefined) {
    throw new EnvValidationError(`${name} is required in production but is not set.`);
  }
  const value = raw.trim();
  if (value === '') {
    throw new EnvValidationError(`${name} is required in production but is empty.`);
  }
  return value;
}

function parseUrl(name: string, value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new EnvValidationError(`${name} must be a valid absolute URL (scheme://host).`);
  }
  return url;
}

function validatePostgresUrl(value: string): void {
  const url = parseUrl('DATABASE_URL', value);
  const scheme = url.protocol.replace(/:$/, '').toLowerCase();
  if (scheme !== 'postgresql' && scheme !== 'postgres') {
    throw new EnvValidationError('DATABASE_URL must use the postgresql:// (or postgres://) scheme.');
  }
  if (!url.hostname) {
    throw new EnvValidationError('DATABASE_URL must include a database host.');
  }
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (dbName === '') {
    throw new EnvValidationError('DATABASE_URL must include a database name.');
  }
  const user = decodeURIComponent(url.username);
  const pass = decodeURIComponent(url.password);
  if (looksLikePlaceholder(user) || looksLikePlaceholder(pass) || isWeakCredential(user) || isWeakCredential(pass)) {
    throw new EnvValidationError('DATABASE_URL still contains placeholder credentials. Provide real database credentials.');
  }
}

/**
 * Validates a single origin: scheme + host (+ optional port), and nothing else.
 * Rejects a path, query, or fragment.
 */
function validateOrigin(entry: string): URL {
  const url = parseUrl('WEB_ORIGIN', entry);
  const scheme = url.protocol.replace(/:$/, '').toLowerCase();
  if (scheme !== 'https' && scheme !== 'http') {
    throw new EnvValidationError('WEB_ORIGIN entries must use the http:// or https:// scheme.');
  }
  if (url.protocol.toLowerCase() !== 'https:') {
    throw new EnvValidationError(
      'WEB_ORIGIN must use https:// in production. Serve the frontend over TLS and set the approved HTTPS origin.',
    );
  }
  if (!url.hostname) {
    throw new EnvValidationError('WEB_ORIGIN must include a host.');
  }
  if ((url.pathname && url.pathname !== '/' && url.pathname !== '') || url.search !== '' || url.hash !== '') {
    throw new EnvValidationError(`WEB_ORIGIN must be an origin only (no path, query, or fragment): ${entry.split('?')[0].split('#')[0]}.`);
  }
  return url;
}

function validateWebOrigin(value: string): void {
  if (looksLikePlaceholder(value)) {
    throw new EnvValidationError('WEB_ORIGIN still contains a placeholder. Provide the approved production origin.');
  }
  const entries = value.split(',').map((s) => s.trim()).filter(Boolean);
  if (entries.length === 0) {
    throw new EnvValidationError('WEB_ORIGIN is required in production but contains no origins.');
  }
  for (const entry of entries) {
    if (looksLikePlaceholder(entry)) {
      throw new EnvValidationError('WEB_ORIGIN still contains a placeholder. Provide the approved production origin.');
    }
    validateOrigin(entry);
  }
}

function validateGotenbergUrl(value: string): void {
  const url = parseUrl('GOTENBERG_URL', value);
  const scheme = url.protocol.replace(/:$/, '').toLowerCase();
  if (scheme !== 'http' && scheme !== 'https') {
    throw new EnvValidationError('GOTENBERG_URL must use the http:// or https:// scheme.');
  }
  if (!url.hostname) {
    throw new EnvValidationError('GOTENBERG_URL must include a host.');
  }
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') {
    throw new EnvValidationError(
      'GOTENBERG_URL must not point at localhost in production. Use the service hostname reachable from the API container.',
    );
  }
}

function validateJwtSecret(value: string): void {
  if (PLACEHOLDER_JWT_SECRETS.has(value) || looksLikePlaceholder(value)) {
    throw new EnvValidationError('JWT_SECRET must be set to a strong, non-placeholder value in production.');
  }
}

function validatePort(value: string | undefined): void {
  if (value === undefined) return;
  const trimmed = value.trim();
  if (trimmed === '') {
    throw new EnvValidationError('PORT is set but empty. Expected an integer between 1 and 65535, or leave it unset for the default.');
  }
  if (!/^[0-9]+$/.test(trimmed)) {
    throw new EnvValidationError(`PORT must be an integer between 1 and 65535 (got a non-numeric value).`);
  }
  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new EnvValidationError('PORT must be an integer between 1 and 65535.');
  }
}

/**
 * Assert that the production environment is complete and well-formed.
 * Throws EnvValidationError (or Error) on the first problem.
 * No-op unless env.NODE_ENV === 'production'.
 */
export function validateProductionEnv(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return;

  validatePostgresUrl(required(env, 'DATABASE_URL'));
  validateWebOrigin(required(env, 'WEB_ORIGIN'));
  validateGotenbergUrl(required(env, 'GOTENBERG_URL'));
  validateJwtSecret(required(env, 'JWT_SECRET'));
  validatePort(env.PORT);
}
