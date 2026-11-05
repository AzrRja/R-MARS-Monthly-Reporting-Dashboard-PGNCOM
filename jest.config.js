module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testMatch: ['**/*.spec.ts'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '<rootDir>/scripts/',
    '<rootDir>/test/integration-',
  ],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  globals: {
    'ts-jest': {
      diagnostics: false,
    },
  },
  setupFiles: ['<rootDir>/test/setup-env.js'],
};
