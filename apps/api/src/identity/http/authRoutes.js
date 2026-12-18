const { registerBody, logInBody, verifyEmailBody } = require('./schema');

async function authRoutes(app) {
  app.post(
    '/auth/register',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Register a new member',
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8, maxLength: 128 },
            firstName: { type: 'string', minLength: 1, maxLength: 100 },
            lastName: { type: 'string', minLength: 1, maxLength: 100 },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const body = registerBody.parse(request.body ?? {});
      const result = await app.identity.registerMember(body);
      return reply.code(201).send({
        ...result,
        message: 'Inscription enregistrée. Consultez vos e-mails pour confirmer votre adresse.',
      });
    },
  );

  app.post(
    '/auth/verify-email',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Confirm email with the token from the verification mail',
        body: {
          type: 'object',
          required: ['token'],
          properties: {
            token: { type: 'string', minLength: 1 },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const { token } = verifyEmailBody.parse(request.body ?? {});
      await app.identity.verifyEmail({ token });
      return reply.send({
        message:
          'Adresse e-mail confirmée. Votre compte est en attente de validation par un administrateur.',
      });
    },
  );

  app.post(
    '/auth/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Log in and receive a JWT',
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string' },
            password: { type: 'string' },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['accessToken', 'tokenType'],
            properties: {
              accessToken: { type: 'string' },
              tokenType: { type: 'string', examples: ['Bearer'] },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const body = logInBody.parse(request.body ?? {});
      const { memberId, role } = await app.identity.logIn(body);
      const accessToken = await reply.jwtSign({ sub: memberId, role });
      return reply.send({ accessToken, tokenType: 'Bearer' });
    },
  );

  app.get(
    '/auth/me',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Current member profile from the Bearer token',
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            required: ['memberId', 'email', 'role'],
            properties: {
              memberId: { type: 'string' },
              email: { type: 'string', format: 'email' },
              role: { type: 'string', enum: ['MEMBER', 'ADMIN'] },
              firstName: { type: ['string', 'null'] },
              lastName: { type: ['string', 'null'] },
            },
          },
        },
      },
    },
    async (request) => {
      return app.identity.getCurrentMember({ memberId: request.user.sub });
    },
  );
}

module.exports = authRoutes;
