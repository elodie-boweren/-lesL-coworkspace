/** Red TDD handoff specs (missing application/HTTP until colleagues implement). */
const acceptanceRedSpecs = [
  'approveRegistration\\.test\\.js',
  'authAdminRoutes\\.test\\.js',
  'bookRecurringSlot\\.test\\.js',
  'bookSpace\\.test\\.js',
  'bookingRecurringRoutes\\.test\\.js',
  'bookingRoutes\\.test\\.js',
  'cancelBooking\\.test\\.js',
  'catalogAdminRoutes\\.test\\.js',
  'createEquipment\\.test\\.js',
  'createSpace\\.test\\.js',
  'deactivateMember\\.test\\.js',
  'getDashboard\\.test\\.js',
  'listBookingsRoutes\\.test\\.js',
  'listMyBookings\\.test\\.js',
  'memberStatusRoutes\\.test\\.js',
  'onRegistrationApproved\\.test\\.js',
  'reportingRoutes\\.test\\.js',
  'rescheduleBooking\\.test\\.js',
  'sendBookingReminders\\.test\\.js',
];

module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  // Keep default `npm test` / CI green; run handoff specs with `npm run test:red`.
  testPathIgnorePatterns: ['/node_modules/', ...acceptanceRedSpecs],
};
