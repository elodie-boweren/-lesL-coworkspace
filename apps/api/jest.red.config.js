/** Runs only the red TDD handoff specs (expected to fail until implemented). */
const base = require('./jest.config.js');

module.exports = {
  ...base,
  testPathIgnorePatterns: ['/node_modules/'],
  testMatch: [
    '**/tests/bookRecurringSlot.test.js',
    '**/tests/bookingRecurringRoutes.test.js',
    '**/tests/deactivateMember.test.js',
    '**/tests/getDashboard.test.js',
    '**/tests/memberStatusRoutes.test.js',
    '**/tests/onRegistrationApproved.test.js',
    '**/tests/reportingRoutes.test.js',
    '**/tests/sendBookingReminders.test.js',
  ],
};
