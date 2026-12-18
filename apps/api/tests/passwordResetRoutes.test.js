const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');
const {
  createInMemoryAuthTokenRepository,
} = require('../src/identity/infrastructure/inMemoryAuthTokenRepository');
const { createCryptoTokenGenerator } = require('../src/identity/infrastructure/cryptoTokenGenerator');
const { createEventBus } = require('../src/shared/eventBus');
const { PASSWORD_RESET_REQUESTED } = require('../src/identity/domain/events');

const MEMBER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('password reset routes', () => {
  let app;
  let memberRepository;
  let authTokenRepository;
  let eventBus;
  let published;
  let currentPasswordHash;
  const tokenGenerator = createCryptoTokenGenerator();

  beforeEach(async () => {
    currentPasswordHash = 'hash:old-password';
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: MEMBER_ID,
        email: 'camille@example.com',
        passwordHash: currentPasswordHash,
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Camille',
        lastName: 'Durand',
      }),
    ]);
    authTokenRepository = createInMemoryAuthTokenRepository();
    eventBus = createEventBus();
    published = [];
    eventBus.subscribe(PASSWORD_RESET_REQUESTED, async (event) => {
      published.push(event);
    });

    app = buildApp({
      eventBus,
      identity: {
        memberRepository,
        authTokenRepository,
        passwordHasher: {
          async hash(plain) {
            return `hash:${plain}`;
          },
          async verify(hash, plain) {
            return hash === `hash:${plain}`;
          },
        },
      },
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('requests a reset, publishes PasswordResetRequested, and stores a hashed token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-password-reset',
      payload: { email: 'camille@example.com' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().message).toMatch(/réinitialisation/i);
    expect(published).toHaveLength(1);
    expect(published[0].email).toBe('camille@example.com');
    expect(published[0].resetUrl).toMatch(
      /\/reinitialiser-mot-de-passe\?token=/,
    );

    const tokens = authTokenRepository.all();
    expect(tokens).toHaveLength(1);
    expect(tokens[0].purpose).toBe('PASSWORD_RESET');
    expect(tokens[0].usedAt).toBeNull();
    expect(tokens[0].tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('returns 200 without publishing when the email is unknown', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-password-reset',
      payload: { email: 'unknown@example.com' },
    });

    expect(res.statusCode).toBe(200);
    expect(published).toHaveLength(0);
    expect(authTokenRepository.all()).toHaveLength(0);
  });

  it('resets the password with a valid token and allows login', async () => {
    const { raw, hash } = tokenGenerator.generate();
    await authTokenRepository.create({
      id: 'token-1',
      memberId: MEMBER_ID,
      purpose: 'PASSWORD_RESET',
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });

    const reset = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token: raw, password: 'new-secret1' },
    });
    expect(reset.statusCode).toBe(200);

    const member = await memberRepository.findById(MEMBER_ID);
    expect(member.passwordHash).toBe('hash:new-secret1');
    expect(authTokenRepository.all()[0].usedAt).toBeInstanceOf(Date);

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'camille@example.com', password: 'new-secret1' },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().accessToken).toBeTruthy();
  });

  it('rejects used or expired tokens', async () => {
    const { raw, hash } = tokenGenerator.generate();
    await authTokenRepository.create({
      id: 'token-expired',
      memberId: MEMBER_ID,
      purpose: 'PASSWORD_RESET',
      tokenHash: hash,
      expiresAt: new Date(Date.now() - 1000),
      usedAt: null,
    });

    const expired = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token: raw, password: 'new-secret1' },
    });
    expect(expired.statusCode).toBe(400);
    expect(expired.json().code).toBe('INVALID_TOKEN');

    const { raw: raw2, hash: hash2 } = tokenGenerator.generate();
    await authTokenRepository.create({
      id: 'token-used',
      memberId: MEMBER_ID,
      purpose: 'PASSWORD_RESET',
      tokenHash: hash2,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: new Date(),
    });

    const used = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token: raw2, password: 'new-secret1' },
    });
    expect(used.statusCode).toBe(400);
    expect(used.json().code).toBe('INVALID_TOKEN');
  });
});
