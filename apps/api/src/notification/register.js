const { assertEmailSender } = require('./domain/emailSender');
const {
  createNodemailerEmailSender,
  smtpConfigFromEnv,
} = require('./infrastructure/nodemailerEmailSender');
const {
  createOnMemberRegistered,
  adminEmailsFromEnv,
} = require('./application/onMemberRegistered');
const { createEventBus } = require('../shared/eventBus');
const { MEMBER_REGISTERED } = require('../identity/domain/events');

/**
 * Decorates the Fastify app with `emailSender` + `eventBus`.
 * Subscribes Notifications to MemberRegistered.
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

  const onMemberRegistered = createOnMemberRegistered({
    emailSender,
    getAdminEmails,
  });
  eventBus.subscribe(MEMBER_REGISTERED, onMemberRegistered);

  app.decorate('emailSender', emailSender);
  app.decorate('eventBus', eventBus);
}

module.exports = { registerNotification };
