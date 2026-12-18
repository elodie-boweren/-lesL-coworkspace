require('./infrastructure/prismaAuthTokenRepository');

const fastifyJwt = require('@fastify/jwt');
const { prisma } = require('../shared/prisma');
const { createPrismaMemberRepository } = require('./infrastructure/prismaMemberRepository');
const { createPrismaAuthTokenRepository } = require('./infrastructure/prismaAuthTokenRepository');
const { createArgon2PasswordHasher } = require('./infrastructure/argon2PasswordHasher');
const { createCryptoTokenGenerator } = require('./infrastructure/cryptoTokenGenerator');
const { createRegisterMember } = require('./application/registerMember');
const { createVerifyEmail } = require('./application/verifyEmail');
const { createRequestPasswordReset } = require('./application/requestPasswordReset');
const { createResetPassword } = require('./application/resetPassword');
const { createLogIn } = require('./application/logIn');
const { createGetCurrentMember } = require('./application/getCurrentMember');
const { createGetMember } = require('./application/getMember');
const { createUpdateProfile } = require('./application/updateProfile');
const { createUpdateMemberProfile } = require('./application/updateMemberProfile');
const { createClearMemberPhoto } = require('./application/clearMemberPhoto');
const { createApproveRegistration } = require('./application/approveRegistration');
const { createDeactivateMember } = require('./application/deactivateMember');
const { createReactivateMember } = require('./application/reactivateMember');
const { createListMembers } = require('./application/listMembers');
const { createSetMemberPhoto } = require('./application/setMemberPhoto');
const { createLocalMemberPhotoStorage } = require('./infrastructure/localMemberPhotoStorage');

function registerIdentity(app, { eventBus, ...overrides } = {}) {
  const memberRepository = overrides.memberRepository ?? createPrismaMemberRepository(prisma);
  const memberPhotoStorage = overrides.memberPhotoStorage ?? createLocalMemberPhotoStorage();
  const authTokenRepository =
    overrides.authTokenRepository ?? createPrismaAuthTokenRepository(prisma);
  const passwordHasher = overrides.passwordHasher ?? createArgon2PasswordHasher();
  const tokenGenerator = createCryptoTokenGenerator();
  const jwtSecret =
    overrides.jwtSecret ??
    process.env.JWT_SECRET ??
    (process.env.NODE_ENV === 'test' ? 'test-only-secret' : undefined);

  app.register(fastifyJwt, {
    secret: jwtSecret,
    sign: { expiresIn: process.env.JWT_EXPIRES_IN || '1h' },
  });

  app.decorate('authenticate', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ code: 'UNAUTHORIZED', message: 'Authentification requise.' });
    }
  });

  app.decorate('requireAdmin', async (request, reply) => {
    if (request.user?.role !== 'ADMIN') {
      return reply
        .code(403)
        .send({ code: 'FORBIDDEN', message: 'Accès réservé aux administrateurs.' });
    }
  });

  const deps = {
    memberRepository,
    authTokenRepository,
    passwordHasher,
    tokenGenerator,
    eventBus,
    logger: app.log,
  };
  const webAppUrl = process.env.WEB_APP_URL || 'http://localhost:5173';

  app.decorate('identity', {
    registerMember: createRegisterMember({
      ...deps,
      webAppUrl,
      verificationTtlMs: Number(process.env.EMAIL_VERIFICATION_TTL_HOURS || 24) * 3600_000,
    }),
    verifyEmail: createVerifyEmail(deps),
    requestPasswordReset: createRequestPasswordReset({
      ...deps,
      webAppUrl,
      passwordResetTtlMs: Number(process.env.PASSWORD_RESET_TTL_HOURS || 1) * 3600_000,
    }),
    resetPassword: createResetPassword(deps),
    logIn: createLogIn(deps),
    getCurrentMember: createGetCurrentMember(deps),
    getMember: createGetMember(deps),
    updateProfile: createUpdateProfile(deps),
    updateMemberProfile: createUpdateMemberProfile(deps),
    setMemberPhoto: createSetMemberPhoto({ memberRepository, memberPhotoStorage }),
    clearMemberPhoto: createClearMemberPhoto({ memberRepository, memberPhotoStorage }),
    memberPhotoStorage,
    approveRegistration: createApproveRegistration({
      memberRepository,
      eventBus,
    }),
    deactivateMember: createDeactivateMember({ memberRepository }),
    reactivateMember: createReactivateMember({ memberRepository }),
    listMembers: createListMembers({ memberRepository }),
  });
}

module.exports = { registerIdentity };
