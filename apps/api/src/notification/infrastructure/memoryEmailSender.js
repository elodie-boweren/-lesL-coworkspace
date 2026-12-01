/**
 * In-memory EmailSender for unit tests (no SMTP).
 */
function createMemoryEmailSender() {
  /** @type {import('../domain/emailSender').EmailMessage[]} */
  const sent = [];

  return {
    sent,
    /**
     * @param {import('../domain/emailSender').EmailMessage} message
     */
    async send(message) {
      sent.push({ ...message });
    },
  };
}

module.exports = { createMemoryEmailSender };
