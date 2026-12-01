const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');
const {
  createOnMemberRegistered,
  adminEmailsFromEnv,
} = require('../src/notification/application/onMemberRegistered');
const { createEventBus } = require('../src/shared/eventBus');
const { MEMBER_REGISTERED, memberRegistered } = require('../src/identity/domain/events');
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
  it('sends NewMemberPendingNotification to admins', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnMemberRegistered({
      emailSender: memory,
      getAdminEmails: () => ['admin@cowork.local'],
    });

    await handler(
      memberRegistered({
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
    expect(memory.sent[0].text).toContain('Ada Lovelace');
  });

  it('fails if no admin emails configured', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnMemberRegistered({
      emailSender: memory,
      getAdminEmails: () => [],
    });

    await expect(handler(memberRegistered({ memberId: 'm1', email: 'x@y.com' }))).rejects.toThrow(
      /ADMIN_EMAILS/,
    );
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

  it('publishes MemberRegistered and emails admins', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/dev/emails/member-registered',
      payload: {
        email: 'new@cowork.local',
        firstName: 'Grace',
        lastName: 'Hopper',
      },
    });

    expect(res.statusCode).toBe(202);
    expect(res.json().event).toBe(MEMBER_REGISTERED);
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toEqual(['admin@cowork.local']);
    expect(memory.sent[0].text).toContain('new@cowork.local');
  });
});
