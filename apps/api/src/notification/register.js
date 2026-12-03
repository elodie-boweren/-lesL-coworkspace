const { assertEmailSender } = require('./domain/emailSender');
const {
  createNodemailerEmailSender,
  smtpConfigFromEnv,
} = require('./infrastructure/nodemailerEmailSender');
const { createOnMemberRegistered } = require('./application/onMemberRegistered');
const {
  createOnMemberEmailVerified,
  adminEmailsFromEnv,
} = require('./application/onMemberEmailVerified');
const { createEventBus } = require('../shared/eventBus');
const {
  MEMBER_REGISTERED,
  MEMBER_EMAIL_VERIFIED,
} = require('../identity/domain/events');

/**
 * Decorates the Fastify app with `emailSender` + `eventBus`.
 * Subscribes Notifications to identity registration events.
 *
 * @param {import('fastify').FastifyInstance} app
 * @param {{
 *   emailSender?: import('./domain/emailSender').EmailSender,
 *   eventBus?: ReturnType<typeof createEventBus>,
 *   getAdminEmails?: () => string[],
 * }} [opts]
 */
function registerNotification(app, opts = {}) {
  const emailSender = opts.emailSender ?? createNodemailerEmailSender(smtpConfigFromEnv());
  const eventBus = opts.eventBus ?? createEventBus();
  const getAdminEmails = opts.getAdminEmails ?? (() => adminEmailsFromEnv());

  assertEmailSender(emailSender);

  eventBus.subscribe(MEMBER_REGISTERED, createOnMemberRegistered({ emailSender }));
  eventBus.subscribe(
    MEMBER_EMAIL_VERIFIED,
    createOnMemberEmailVerified({ emailSender, getAdminEmails }),
  );

  app.decorate('emailSender', emailSender);
  app.decorate('eventBus', eventBus);
}

module.exports = { registerNotification };
