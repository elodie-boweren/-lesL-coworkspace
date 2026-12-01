const {
  createNodemailerEmailSender,
  smtpConfigFromEnv,
} = require('../src/notification/infrastructure/nodemailerEmailSender');
const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');
const { buildApp } = require('../src/app');

describe('smtpConfigFromEnv', () => {
  it('reads host, port and from with defaults', () => {
    expect(
      smtpConfigFromEnv({
        SMTP_HOST: 'smtp.example',
        SMTP_PORT: '2525',
        SMTP_FROM: 'App <a@b.c>',
      }),
    ).toEqual({
      host: 'smtp.example',
      port: 2525,
      from: 'App <a@b.c>',
      secure: false,
    });
  });
});

describe('createNodemailerEmailSender', () => {
  it('delegates to the transporter', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: '1' });
    const sender = createNodemailerEmailSender(
      { host: 'localhost', port: 1025, from: 'from@cowork.local' },
      { sendMail },
    );

    await sender.send({
      to: 'to@cowork.local',
      subject: 'Hello',
      text: 'World',
    });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'from@cowork.local',
        to: 'to@cowork.local',
        subject: 'Hello',
        text: 'World',
      }),
    );
  });
});

describe('POST /dev/emails/test', () => {
  let app;
  let memory;

  beforeAll(async () => {
    memory = createMemoryEmailSender();
    app = buildApp({ emailSender: memory });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('queues a test email through emailSender', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/dev/emails/test',
      payload: { to: 'qa@cowork.local' },
    });

    expect(res.statusCode).toBe(202);
    expect(res.json()).toEqual({ ok: true, to: 'qa@cowork.local' });
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('qa@cowork.local');
    expect(memory.sent[0].subject).toMatch(/Test/i);
  });
});
