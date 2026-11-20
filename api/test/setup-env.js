// Test environment setup — provides required secrets for auth module initialization.
// These values are ONLY used in test runs and are explicitly non-production placeholders.
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test-jwt-secret-for-unit-tests-only-not-for-any-deployment';
}
