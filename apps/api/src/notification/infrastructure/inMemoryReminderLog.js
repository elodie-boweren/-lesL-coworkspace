/**
 * In-memory reminder dedupe for tests.
 */
function createInMemoryReminderLog(initialSent = []) {
  const sent = new Set(initialSent);

  return {
    async wasSent(bookingId) {
      return sent.has(bookingId);
    },

    async markSent(bookingId) {
      sent.add(bookingId);
    },
  };
}

module.exports = { createInMemoryReminderLog };
