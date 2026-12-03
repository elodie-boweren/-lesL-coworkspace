const nodemailer = require('nodemailer');

/**
 * @typedef {object} SmtpConfig
 * @property {string} host
 * @property {number} port
 * @property {string} from
 * @property {boolean} [secure]
 */

/**
 * Nodemailer adapter for the EmailSender port.
 * Locally: Mailpit (SMTP_HOST/SMTP_PORT). Production: real SMTP with same shape.
 *
 * @param {SmtpConfig} config
 * @param {import('nodemailer').Transporter} [transporter] inject for tests
 * @returns {import('../domain/emailSender').EmailSender}
 */
function createNodemailerEmailSender(config, transporter) {
  const transport =
    transporter ??
    nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure ?? false,
    });

  return {
    /**
     * @param {import('../domain/emailSender').EmailMessage} message
     */
    async send(message) {
      await transport.sendMail({
        from: message.from ?? config.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    },
  };
}

/**
 * Read SMTP settings from process.env (root `.env` via `--env-file` in npm run dev).
 * @returns {SmtpConfig}
 */
function smtpConfigFromEnv(env = process.env) {
  const host = env.SMTP_HOST || 'localhost';
  const port = Number(env.SMTP_PORT) || 1025;
  const from = env.SMTP_FROM || "CoWork'Space <noreply@cowork.local>";

  return { host, port, from, secure: false };
}

module.exports = {
  createNodemailerEmailSender,
  smtpConfigFromEnv,
};
