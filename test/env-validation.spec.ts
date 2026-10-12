import { validateProductionEnv, EnvValidationError } from '../src/common/env-validation';

const VALID_DB_URL = 'postgresql://rmars_user:Str0ngPassw0rd@db.internal:5432/rmars_prod?schema=public';
const VALID_WEB_ORIGIN = 'https://rmars.example.co.id';
const VALID_GOTENBERG_URL = 'http://gotenberg:3000';
const VALID_JWT_SECRET = 'Zx9-qL2vR8pK4mN6tB1yC3wA5sD7fG0hJ2kL4mN6pQ8';

function prodEnv(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  const base: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    DATABASE_URL: VALID_DB_URL,
    WEB_ORIGIN: VALID_WEB_ORIGIN,
    GOTENBERG_URL: VALID_GOTENBERG_URL,
    JWT_SECRET: VALID_JWT_SECRET,
  };
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete base[k];
    else base[k] = v;
  }
  return base;
}

function expectError(env: NodeJS.ProcessEnv, contains: string): EnvValidationError {
  let caught: unknown;
  try {
    validateProductionEnv(env);
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(EnvValidationError);
  const message = (caught as Error).message;
  expect(message).toContain(contains);
  // Never leak secret material into messages.
  expect(message).not.toContain(VALID_JWT_SECRET);
  expect(message).not.toContain('Str0ngPassw0rd');
  return caught as EnvValidationError;
}

describe('Phase F-03 — production environment fail-fast validation', () => {
  test('1. non-production mode is a no-op (missing everything is fine)', () => {
    expect(() => validateProductionEnv({ NODE_ENV: 'development' })).not.toThrow();
    expect(() => validateProductionEnv({ NODE_ENV: 'test' })).not.toThrow();
    expect(() => validateProductionEnv({})).not.toThrow();
  });

  test('2. valid production configuration passes', () => {
    expect(() => validateProductionEnv(prodEnv())).not.toThrow();
  });

  test('3. valid production configuration passes with explicit PORT', () => {
    expect(() => validateProductionEnv(prodEnv({ PORT: '3000' }))).not.toThrow();
  });

  test('4. missing DATABASE_URL fails', () => {
    expectError(prodEnv({ DATABASE_URL: undefined }), 'DATABASE_URL');
  });

  test('5. blank DATABASE_URL fails', () => {
    expectError(prodEnv({ DATABASE_URL: '   ' }), 'DATABASE_URL');
  });

  test('6. malformed (non-URL) DATABASE_URL fails', () => {
    expectError(prodEnv({ DATABASE_URL: 'not-a-url' }), 'DATABASE_URL');
  });

  test('7. DATABASE_URL with wrong scheme fails', () => {
    expectError(prodEnv({ DATABASE_URL: 'mysql://u:p@host:3306/db' }), 'postgresql');
  });

  test('8. DATABASE_URL without a database name fails', () => {
    expectError(prodEnv({ DATABASE_URL: 'postgresql://u:p@host:5432' }), 'database name');
  });

  test('9. DATABASE_URL placeholder credentials fail', () => {
    expectError(prodEnv({ DATABASE_URL: 'postgresql://user:password@localhost:5432/rmars?schema=public' }), 'placeholder');
  });

  test('10. missing WEB_ORIGIN fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: undefined }), 'WEB_ORIGIN');
  });

  test('11. blank WEB_ORIGIN fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: '   ' }), 'WEB_ORIGIN');
  });

  test('12. non-HTTPS production WEB_ORIGIN fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: 'http://rmars.example.co.id' }), 'https');
  });

  test('13. placeholder WEB_ORIGIN fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: 'https://<approved-domain>' }), 'placeholder');
  });

  test('14. WEB_ORIGIN with a path fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: 'https://rmars.example.co.id/app' }), 'origin only');
  });

  test('15. WEB_ORIGIN with a query fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: 'https://rmars.example.co.id?x=1' }), 'origin only');
  });

  test('16. WEB_ORIGIN with a fragment fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: 'https://rmars.example.co.id#top' }), 'origin only');
  });

  test('17. multiple comma-separated HTTPS origins are accepted', () => {
    expect(() => validateProductionEnv(prodEnv({ WEB_ORIGIN: 'https://a.example.co.id, https://b.example.co.id' }))).not.toThrow();
  });

  test('18. a single invalid entry among several fails', () => {
    expectError(prodEnv({ WEB_ORIGIN: 'https://a.example.co.id, http://b.example.co.id' }), 'https');
  });

  test('19. missing GOTENBERG_URL fails', () => {
    expectError(prodEnv({ GOTENBERG_URL: undefined }), 'GOTENBERG_URL');
  });

  test('20. malformed GOTENBERG_URL fails', () => {
    expectError(prodEnv({ GOTENBERG_URL: 'gotenberg' }), 'GOTENBERG_URL');
  });

  test('21. localhost GOTENBERG_URL fails in production', () => {
    expectError(prodEnv({ GOTENBERG_URL: 'http://localhost:3000' }), 'localhost');
  });

  test('22. 127.0.0.1 GOTENBERG_URL fails in production', () => {
    expectError(prodEnv({ GOTENBERG_URL: 'http://127.0.0.1:3000' }), 'localhost');
  });

  test('23. missing JWT_SECRET fails', () => {
    expectError(prodEnv({ JWT_SECRET: undefined }), 'JWT_SECRET');
  });

  test('24. blank JWT_SECRET fails', () => {
    expectError(prodEnv({ JWT_SECRET: '   ' }), 'JWT_SECRET');
  });

  test('25. known JWT placeholder is rejected', () => {
    expectError(prodEnv({ JWT_SECRET: 'change-me-in-production-use-strong-secret' }), 'JWT_SECRET');
  });

  test('26. dev JWT fallback secret is rejected in production', () => {
    expectError(prodEnv({ JWT_SECRET: 'dev-jwt-secret-not-for-production-please-set-JWT_SECRET' }), 'JWT_SECRET');
  });

  test('27. invalid PORT fails', () => {
    expectError(prodEnv({ PORT: 'abc' }), 'PORT');
  });

  test('28. out-of-range PORT fails', () => {
    expectError(prodEnv({ PORT: '70000' }), 'PORT');
  });

  test('29. blank PORT fails', () => {
    expectError(prodEnv({ PORT: '  ' }), 'PORT');
  });

  test('30. error messages never echo secret values', () => {
    const err = expectError(
      prodEnv({ DATABASE_URL: 'postgresql://u:SuperSecretPw@host:5432/db' , GOTENBERG_URL: 'http://localhost:3000' }),
      'GOTENBERG_URL',
    );
    expect(err.message).not.toContain('SuperSecretPw');
  });
});
