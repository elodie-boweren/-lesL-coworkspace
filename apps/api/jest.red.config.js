/** Runs only the red TDD handoff specs (expected to fail until implemented). */
const base = require('./jest.config.js');

module.exports = {
  ...base,
  testPathIgnorePatterns: ['/node_modules/'],
  testMatch: [
    '**/tests/onRegistrationApproved.test.js',
  ],
};
