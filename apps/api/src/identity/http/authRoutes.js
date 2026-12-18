const {
  registerBody,
  logInBody,
  verifyEmailBody,
  requestPasswordResetBody,
  resetPasswordBody,
  updateProfileBody,
} = require('./schema');

function toDirectoryMember(member) {
  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
  };
}

async function authRoutes(app) {
  app.get(
    '/members/directory',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Active colleagues for meeting invitations (names only, excludes self)',
        security: [{ bearerAuth: [] }],
      },
    },
    async (request) => {
      const members = await app.identity.listMembers({ status: 'ACTIVE' });
      return members.filter((member) => member.id !== request.user.sub).map(toDirectoryMember);
    },
  );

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
    '/auth/request-password-reset',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Request a password-reset email (always succeeds to avoid enumeration)',
        body: {
          type: 'object',
          required: ['email'],
          properties: {
            email: { type: 'string' },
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
      const body = requestPasswordResetBody.parse(request.body ?? {});
      await app.identity.requestPasswordReset(body);
      return reply.send({
        message:
          'Si un compte existe pour cette adresse, un e-mail de réinitialisation a été envoyé.',
      });
    },
  );

  app.post(
    '/auth/reset-password',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Set a new password with a single-use reset token',
        body: {
          type: 'object',
          required: ['token', 'password'],
          properties: {
            token: { type: 'string', minLength: 1 },
            password: { type: 'string', minLength: 8, maxLength: 128 },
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
      const body = resetPasswordBody.parse(request.body ?? {});
      await app.identity.resetPassword(body);
      return reply.send({
        message: 'Mot de passe mis à jour. Vous pouvez vous connecter.',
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

  const meProfileResponse = {
    type: 'object',
    required: ['memberId', 'email', 'role', 'accountStatus'],
    properties: {
      memberId: { type: 'string' },
      email: { type: 'string', format: 'email' },
      role: { type: 'string', enum: ['MEMBER', 'ADMIN'] },
      accountStatus: {
        type: 'string',
        enum: ['PENDING_EMAIL_VERIFICATION', 'PENDING_APPROVAL', 'ACTIVE', 'INACTIVE'],
      },
      firstName: { type: ['string', 'null'] },
      lastName: { type: ['string', 'null'] },
      phone: { type: ['string', 'null'] },
      photoUrl: { type: ['string', 'null'] },
    },
  };

  app.get(
    '/auth/me',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Current member profile from the Bearer token',
        security: [{ bearerAuth: [] }],
        response: {
          200: meProfileResponse,
        },
      },
    },
    async (request) => {
      return app.identity.getCurrentMember({ memberId: request.user.sub });
    },
  );

  app.patch(
    '/auth/me',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Update current member profile (name, phone)',
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            firstName: { type: ['string', 'null'], maxLength: 100 },
            lastName: { type: ['string', 'null'], maxLength: 100 },
            phone: { type: ['string', 'null'], maxLength: 30 },
          },
        },
        response: {
          200: meProfileResponse,
        },
      },
    },
    async (request) => {
      const body = updateProfileBody.parse(request.body ?? {});
      return app.identity.updateProfile({
        memberId: request.user.sub,
        ...body,
      });
    },
  );

  app.post(
    '/auth/me/photo',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Upload or replace the current member profile photo',
        security: [{ bearerAuth: [] }],
        consumes: ['multipart/form-data'],
        response: {
          200: meProfileResponse,
        },
      },
    },
    async (request) => {
      const { InvalidProfilePhotoError } = require('../domain/errors');
      const file = await request.file({ limits: { fileSize: 5 * 1024 * 1024 } });
      if (!file) throw new InvalidProfilePhotoError();
      return app.identity.setMemberPhoto({
        memberId: request.user.sub,
        mimeType: file.mimetype,
        stream: file.file,
      });
    },
  );
}

module.exports = authRoutes;
