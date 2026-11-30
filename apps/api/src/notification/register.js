const { assertEmailSender } = require('./domain/emailSender');
const {
  createNodemailerEmailSender,
  smtpConfigFromEnv,
} = require('./infrastructure/nodemailerEmailSender');

/**
 * Decorates the Fastify app with `emailSender`.
 * @param {import('fastify').FastifyInstance} app
 * @param {{ emailSender?: import('./domain/emailSender').EmailSender }} [opts]
 */
function registerNotification(app, opts = {}) {
  const emailSender = opts.emailSender ?? createNodemailerEmailSender(smtpConfigFromEnv());

  assertEmailSender(emailSender);
  app.decorate('emailSender', emailSender);
}

module.exports = { registerNotification };
