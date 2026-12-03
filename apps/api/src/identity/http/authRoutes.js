const { registerBody, logInBody, verifyEmailBody } = require('./schema');

async function authRoutes(app) {
  app.post('/auth/register', async (request, reply) => {
    const body = registerBody.parse(request.body ?? {});
    const result = await app.identity.registerMember(body);
    return reply.code(201).send({
      ...result,
      message: 'Inscription enregistrée. Consultez vos e-mails pour confirmer votre adresse.',
    });
  });

  app.post('/auth/verify-email', async (request, reply) => {
    const { token } = verifyEmailBody.parse(request.body ?? {});
    await app.identity.verifyEmail({ token });
    return reply.send({
      message:
        'Adresse e-mail confirmée. Votre compte est en attente de validation par un administrateur.',
    });
  });

  app.post('/auth/login', async (request, reply) => {
    const body = logInBody.parse(request.body ?? {});
    const { memberId, role } = await app.identity.logIn(body);
    const accessToken = await reply.jwtSign({ sub: memberId, role });
    return reply.send({ accessToken, tokenType: 'Bearer' });
  });

  app.get('/auth/me', { onRequest: [app.authenticate] }, async (request) => {
    return { memberId: request.user.sub, role: request.user.role };
  });
}

module.exports = authRoutes;
