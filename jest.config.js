module.exports = {
  testEnvironment: 'node',
  setupFiles: ['./tests/setup-env.js'],
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageThreshold: { global: { lines: 90 } },
  coverageDirectory: 'coverage',
};
