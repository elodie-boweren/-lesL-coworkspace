/** Runs only the red TDD handoff specs (expected to fail until implemented). */
const base = require('./jest.config.js');

module.exports = {
  ...base,
  testPathIgnorePatterns: ['/node_modules/'],
  testMatch: [
    '**/tests/approveRegistration.test.js',
    '**/tests/authAdminRoutes.test.js',
    '**/tests/bookRecurringSlot.test.js',
    '**/tests/bookSpace.test.js',
    '**/tests/bookingRecurringRoutes.test.js',
    '**/tests/bookingRoutes.test.js',
    '**/tests/cancelBooking.test.js',
    '**/tests/catalogAdminRoutes.test.js',
    '**/tests/createEquipment.test.js',
    '**/tests/createSpace.test.js',
    '**/tests/deactivateMember.test.js',
    '**/tests/getDashboard.test.js',
    '**/tests/listBookingsRoutes.test.js',
    '**/tests/listMyBookings.test.js',
    '**/tests/memberStatusRoutes.test.js',
    '**/tests/onRegistrationApproved.test.js',
    '**/tests/reportingRoutes.test.js',
    '**/tests/rescheduleBooking.test.js',
    '**/tests/sendBookingReminders.test.js',
  ],
};
