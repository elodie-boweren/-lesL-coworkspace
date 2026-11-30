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
}

module.exports = devEmailRoutes;
