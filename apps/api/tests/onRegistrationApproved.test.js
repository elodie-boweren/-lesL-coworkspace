const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');
const {
  createOnRegistrationApproved,
} = require('../src/notification/application/onRegistrationApproved');
const { createEventBus } = require('../src/shared/eventBus');
const { REGISTRATION_APPROVED, registrationApproved } = require('../src/identity/domain/events');
const { registrationApprovedEmail } = require('../src/notification/application/mailTemplates');

describe('onRegistrationApproved (acceptance NT-A02)', () => {
  it('sends the approval email to the member', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnRegistrationApproved({ emailSender: memory });

    await handler(
      registrationApproved({
        memberId: 'm1',
        email: 'newbie@cowork.local',
        firstName: 'Camille',
        lastName: 'Durand',
      }),
    );

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0]).toEqual(
      registrationApprovedEmail({
        to: 'newbie@cowork.local',
        memberName: 'Camille Durand',
      }),
    );
  });

  it('subscribes to RegistrationApproved on the event bus', async () => {
    const memory = createMemoryEmailSender();
    const eventBus = createEventBus();
    const handler = createOnRegistrationApproved({ emailSender: memory });
    eventBus.subscribe(REGISTRATION_APPROVED, handler);

    await eventBus.publish(
      REGISTRATION_APPROVED,
      registrationApproved({
        memberId: 'm1',
        email: 'newbie@cowork.local',
        firstName: 'Camille',
      }),
    );

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('newbie@cowork.local');
    expect(memory.sent[0].subject).toMatch(/validée/i);
  });
});
