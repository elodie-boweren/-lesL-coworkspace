const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');
const { createOnMemberRegistered } = require('../src/notification/application/onMemberRegistered');
const {
  createOnMemberEmailVerified,
  adminEmailsFromEnv,
} = require('../src/notification/application/onMemberEmailVerified');
const {
  createOnPasswordResetRequested,
} = require('../src/notification/application/onPasswordResetRequested');
const { createEventBus } = require('../src/shared/eventBus');
const {
  MEMBER_REGISTERED,
  MEMBER_EMAIL_VERIFIED,
  memberRegistered,
  memberEmailVerified,
  passwordResetRequested,
} = require('../src/identity/domain/events');
const { buildApp } = require('../src/app');

describe('adminEmailsFromEnv', () => {
  it('parses comma-separated emails', () => {
    expect(adminEmailsFromEnv({ ADMIN_EMAILS: ' a@x.com, b@y.com ' })).toEqual([
      'a@x.com',
      'b@y.com',
    ]);
  });
});

describe('onMemberRegistered', () => {
  it('sends email verification link to the member', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnMemberRegistered({ emailSender: memory });

    await handler(
      memberRegistered({
        memberId: 'm1',
        email: 'newbie@cowork.local',
        firstName: 'Ada',
        lastName: 'Lovelace',
        verificationUrl: 'https://cowork.local/verify?token=abc',
      }),
    );

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('newbie@cowork.local');
    expect(memory.sent[0].subject).toMatch(/e-mail/i);
    expect(memory.sent[0].text).toContain('https://cowork.local/verify?token=abc');
    expect(memory.sent[0].text).toContain('Ada Lovelace');
  });

  it('requires verificationUrl', async () => {
    expect(() => memberRegistered({ memberId: 'm1', email: 'x@y.com' })).toThrow(/verificationUrl/);
  });
});

describe('onPasswordResetRequested', () => {
  it('sends password reset link to the member', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnPasswordResetRequested({ emailSender: memory });

    await handler(
      passwordResetRequested({
        memberId: 'm1',
        email: 'camille@cowork.local',
        firstName: 'Camille',
        lastName: 'Durand',
        resetUrl: 'https://cowork.local/reinitialiser-mot-de-passe?token=abc',
      }),
    );

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('camille@cowork.local');
    expect(memory.sent[0].subject).toMatch(/mot de passe/i);
    expect(memory.sent[0].text).toContain(
      'https://cowork.local/reinitialiser-mot-de-passe?token=abc',
    );
    expect(memory.sent[0].text).toContain('Camille Durand');
  });

  it('requires resetUrl', async () => {
    expect(() => passwordResetRequested({ memberId: 'm1', email: 'x@y.com' })).toThrow(/resetUrl/);
  });
});

describe('onMemberEmailVerified', () => {
  it('notifies admins that a member awaits approval', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnMemberEmailVerified({
      emailSender: memory,
      getAdminEmails: () => ['admin@cowork.local'],
    });

    await handler(
      memberEmailVerified({
        memberId: 'm1',
        email: 'newbie@cowork.local',
        firstName: 'Ada',
        lastName: 'Lovelace',
      }),
    );

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toEqual(['admin@cowork.local']);
    expect(memory.sent[0].subject).toMatch(/attente/i);
    expect(memory.sent[0].text).toContain('newbie@cowork.local');
  });

  it('fails if no admin emails configured', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnMemberEmailVerified({
      emailSender: memory,
      getAdminEmails: () => [],
    });

    await expect(
      handler(memberEmailVerified({ memberId: 'm1', email: 'x@y.com' })),
    ).rejects.toThrow(/ADMIN_EMAILS/);
  });
});

describe('POST /dev/emails/member-registered', () => {
  let app;
  let memory;

  beforeAll(async () => {
    memory = createMemoryEmailSender();
    app = buildApp({
      emailSender: memory,
      eventBus: createEventBus(),
      getAdminEmails: () => ['admin@cowork.local'],
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('publishes MemberRegistered and emails the member a verify link', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/dev/emails/member-registered',
      payload: {
        email: 'new@cowork.local',
        firstName: 'Grace',
        lastName: 'Hopper',
        verificationUrl: 'https://cowork.local/verify?token=xyz',
      },
    });

    expect(res.statusCode).toBe(202);
    expect(res.json().event).toBe(MEMBER_REGISTERED);
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('new@cowork.local');
    expect(memory.sent[0].text).toContain('https://cowork.local/verify?token=xyz');
  });
});

describe('POST /dev/emails/member-email-verified', () => {
  let app;
  let memory;

  beforeAll(async () => {
    memory = createMemoryEmailSender();
    app = buildApp({
      emailSender: memory,
      eventBus: createEventBus(),
      getAdminEmails: () => ['admin@cowork.local'],
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('publishes MemberEmailVerified and emails admins', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/dev/emails/member-email-verified',
      payload: {
        email: 'new@cowork.local',
        firstName: 'Grace',
        lastName: 'Hopper',
      },
    });

    expect(res.statusCode).toBe(202);
    expect(res.json().event).toBe(MEMBER_EMAIL_VERIFIED);
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toEqual(['admin@cowork.local']);
    expect(memory.sent[0].text).toContain('new@cowork.local');
  });
});
