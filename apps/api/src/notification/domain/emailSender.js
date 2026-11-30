/**
 * Port: outgoing email (Notifications bounded context).
 *
 * Implementations live in infrastructure (Nodemailer, in-memory for tests).
 * Domain / application code depends on this contract only — not on Nodemailer.
 *
 * @typedef {object} EmailMessage
 * @property {string|string[]} to
 * @property {string} subject
 * @property {string} text
 * @property {string} [html]
 * @property {string} [from]
 *
 * @typedef {object} EmailSender
 * @property {(message: EmailMessage) => Promise<void>} send
 */

/**
 * @param {unknown} sender
 * @returns {asserts sender is EmailSender}
 */
function assertEmailSender(sender) {
  if (!sender || typeof sender.send !== 'function') {
    throw new TypeError('emailSender must implement send(message)');
  }
}

module.exports = { assertEmailSender };
