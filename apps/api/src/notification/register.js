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
const { createOnPasswordResetRequested } = require('./application/onPasswordResetRequested');
const { createOnBookingConfirmed } = require('./application/onBookingConfirmed');
const { createOnBookingCancelled } = require('./application/onBookingCancelled');
const { createOnBookingRescheduled } = require('./application/onBookingRescheduled');
const { createOnMeetingInvitationSent } = require('./application/onMeetingInvitationSent');
const {
  createOnMeetingInvitationCancelled,
} = require('./application/onMeetingInvitationCancelled');
const {
  createOnMeetingInvitationRescheduled,
} = require('./application/onMeetingInvitationRescheduled');
const { createEventBus } = require('../shared/eventBus');
const {
  MEMBER_REGISTERED,
  MEMBER_EMAIL_VERIFIED,
  PASSWORD_RESET_REQUESTED,
} = require('../identity/domain/events');
const {
  BOOKING_CONFIRMED,
  BOOKING_CANCELLED,
  BOOKING_RESCHEDULED,
  MEETING_INVITATION_SENT,
  MEETING_INVITATION_CANCELLED,
  MEETING_INVITATION_RESCHEDULED,
} = require('../booking/domain/events');

/**
 * Decorates the Fastify app with `emailSender` + `eventBus`.
 * Subscribes Notifications to identity + booking domain events.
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
  eventBus.subscribe(
    PASSWORD_RESET_REQUESTED,
    createOnPasswordResetRequested({ emailSender }),
  );

  eventBus.subscribe(BOOKING_CONFIRMED, createOnBookingConfirmed({ emailSender }));
  eventBus.subscribe(BOOKING_CANCELLED, createOnBookingCancelled({ emailSender }));
  eventBus.subscribe(BOOKING_RESCHEDULED, createOnBookingRescheduled({ emailSender }));
  eventBus.subscribe(MEETING_INVITATION_SENT, createOnMeetingInvitationSent({ emailSender }));
  eventBus.subscribe(
    MEETING_INVITATION_CANCELLED,
    createOnMeetingInvitationCancelled({ emailSender }),
  );
  eventBus.subscribe(
    MEETING_INVITATION_RESCHEDULED,
    createOnMeetingInvitationRescheduled({ emailSender }),
  );

  app.decorate('emailSender', emailSender);
  app.decorate('eventBus', eventBus);
}

module.exports = { registerNotification };
