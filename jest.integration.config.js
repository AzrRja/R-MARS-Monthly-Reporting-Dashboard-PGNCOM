// Jest config for the integration specs.
//
// `jest.config.js` deliberately lists `<rootDir>/test/integration-` in
// `testPathIgnorePatterns`, because those specs need a live PostgreSQL and must
// not run as part of `npm test`. The problem is that Jest applies
// `testPathIgnorePatterns` even when a file is named explicitly on the command
// line, so `npm run test:integration` (which names the file) could never run
// anything: it exited 1 with "No tests found" and silently verified nothing.
//
// This config drops ONLY that one ignore entry, so the integration specs become
// runnable while `npm test` keeps excluding them.
//
// Prerequisites (see docs/INTEGRATION_TEST_SETUP.md):
//   1. docker compose -f docker-compose.test.yml --env-file .env.test up -d
//   2. npx prisma migrate deploy
//   3. DATABASE_URL must point at a LOCAL host and a database named one of
//      rmars_dev / rmars_test / rmars_integration. The specs refuse to run
//      otherwise, and they never run against production data.

const base = require('./jest.config.js');

module.exports = {
  ...base,
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/scripts/'],
};
