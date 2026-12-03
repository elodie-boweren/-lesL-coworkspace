const {
  MEMBER_REGISTERED,
  MEMBER_EMAIL_VERIFIED,
  memberRegistered,
  memberEmailVerified,
} = require('../../identity/domain/events');

/**
 * Dev-only helpers to verify SMTP / Mailpit wiring.
 * Disabled when NODE_ENV === 'production'.
 */
async function devEmailRoutes(app) {
  if (process.env.NODE_ENV === 'production') {
    return;
  }

  app.post('/dev/emails/test', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' ? request.body : {};
    const to = body.to || process.env.SMTP_TEST_TO || 'test@cowork.local';

    await app.emailSender.send({
      to,
      subject: "Test CoWork'Space — Nodemailer / Mailpit",
      text: [
        'Ceci est un email de test.',
        `Envoyé à : ${to}`,
        `Horodatage : ${new Date().toISOString()}`,
        '',
        'Si vous voyez ce message dans Mailpit (http://localhost:8025), SMTP est OK.',
      ].join('\n'),
    });

    return reply.code(202).send({ ok: true, to });
  });

  /**
   * MemberRegistered → verification email to the member.
   */
  app.post('/dev/emails/member-registered', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' ? request.body : {};
    const event = memberRegistered({
      memberId: body.memberId || 'dev-member-id',
      email: body.email || 'newbie@cowork.local',
      firstName: body.firstName || 'Ada',
      lastName: body.lastName || 'Lovelace',
      verificationUrl:
        body.verificationUrl || 'https://cowork.local/verify?token=dev-token',
    });

    await app.eventBus.publish(MEMBER_REGISTERED, event);

    return reply.code(202).send({
      ok: true,
      event: MEMBER_REGISTERED,
      memberEmail: event.email,
    });
  });

  /**
   * MemberEmailVerified → NEW_MEMBER_PENDING to ADMIN_EMAILS.
   */
  app.post('/dev/emails/member-email-verified', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' ? request.body : {};
    const event = memberEmailVerified({
      memberId: body.memberId || 'dev-member-id',
      email: body.email || 'newbie@cowork.local',
      firstName: body.firstName || 'Ada',
      lastName: body.lastName || 'Lovelace',
    });

    await app.eventBus.publish(MEMBER_EMAIL_VERIFIED, event);

    return reply.code(202).send({
      ok: true,
      event: MEMBER_EMAIL_VERIFIED,
      memberEmail: event.email,
    });
  });
}

module.exports = devEmailRoutes;
