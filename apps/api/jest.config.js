/** Red TDD handoff specs (missing application/HTTP until colleagues implement). */
const acceptanceRedSpecs = [
  'onRegistrationApproved\\.test\\.js',
];

module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  // Keep default `npm test` / CI green; run handoff specs with `npm run test:red`.
  testPathIgnorePatterns: ['/node_modules/', ...acceptanceRedSpecs],
};
