const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');
const { createOnBookingConfirmed } = require('../src/notification/application/onBookingConfirmed');
const { createOnBookingCancelled } = require('../src/notification/application/onBookingCancelled');
const {
  createOnBookingRescheduled,
} = require('../src/notification/application/onBookingRescheduled');
const { createEventBus } = require('../src/shared/eventBus');
const {
  BOOKING_CONFIRMED,
  BOOKING_CANCELLED,
  BOOKING_RESCHEDULED,
  bookingConfirmed,
  bookingCancelled,
  bookingRescheduled,
} = require('../src/booking/domain/events');

const slot = {
  startsAt: new Date('2026-12-01T09:00:00.000Z'),
  endsAt: new Date('2026-12-01T11:00:00.000Z'),
};

const baseProps = {
  bookingId: 'b1',
  memberId: 'm1',
  email: 'ada@cowork.local',
  memberName: 'Ada Lovelace',
  spaceName: 'Salle A',
  ...slot,
};

describe('onBookingConfirmed', () => {
  it('sends confirmation email to the member', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnBookingConfirmed({ emailSender: memory });

    await handler(bookingConfirmed(baseProps));

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('ada@cowork.local');
    expect(memory.sent[0].subject).toMatch(/Confirmation/i);
    expect(memory.sent[0].text).toContain('Salle A');
    expect(memory.sent[0].text).toContain('Ada Lovelace');
  });

  it('requires email, spaceName and slot', () => {
    expect(() => bookingConfirmed({ ...baseProps, email: '' })).toThrow(/email/);
    expect(() => bookingConfirmed({ ...baseProps, spaceName: '' })).toThrow(/spaceName/);
    expect(() => bookingConfirmed({ ...baseProps, startsAt: undefined })).toThrow(/startsAt/);
  });
});

describe('onBookingCancelled', () => {
  it('sends cancellation email to the member', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnBookingCancelled({ emailSender: memory });

    await handler(bookingCancelled(baseProps));

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].to).toBe('ada@cowork.local');
    expect(memory.sent[0].subject).toMatch(/Annulation/i);
    expect(memory.sent[0].text).toMatch(/annul/i);
    expect(memory.sent[0].text).toContain('Salle A');
  });
});

describe('onBookingRescheduled', () => {
  it('sends modification-accepted email with previous and new slots', async () => {
    const memory = createMemoryEmailSender();
    const handler = createOnBookingRescheduled({ emailSender: memory });

    await handler(
      bookingRescheduled({
        ...baseProps,
        previousStartsAt: new Date('2026-12-01T09:00:00.000Z'),
        previousEndsAt: new Date('2026-12-01T10:00:00.000Z'),
        startsAt: new Date('2026-12-01T14:00:00.000Z'),
        endsAt: new Date('2026-12-01T16:00:00.000Z'),
      }),
    );

    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].subject).toMatch(/Modification.*confirmée/i);
    expect(memory.sent[0].text).toMatch(/acceptée/i);
    expect(memory.sent[0].text).toContain('Nouveau créneau');
    expect(memory.sent[0].text).toContain('Ancien créneau');
  });

  it('requires previous slot', () => {
    expect(() =>
      bookingRescheduled({
        ...baseProps,
        previousStartsAt: undefined,
        previousEndsAt: undefined,
      }),
    ).toThrow(/previousStartsAt/);
  });
});

describe('eventBus wiring (booking handlers)', () => {
  let memory;
  let eventBus;

  beforeEach(() => {
    memory = createMemoryEmailSender();
    eventBus = createEventBus();
    eventBus.subscribe(BOOKING_CONFIRMED, createOnBookingConfirmed({ emailSender: memory }));
    eventBus.subscribe(BOOKING_CANCELLED, createOnBookingCancelled({ emailSender: memory }));
    eventBus.subscribe(BOOKING_RESCHEDULED, createOnBookingRescheduled({ emailSender: memory }));
  });

  it('routes BookingConfirmed to the confirmation email', async () => {
    await eventBus.publish(BOOKING_CONFIRMED, bookingConfirmed(baseProps));
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].subject).toMatch(/Confirmation/i);
  });

  it('routes BookingCancelled to the cancellation email', async () => {
    await eventBus.publish(BOOKING_CANCELLED, bookingCancelled(baseProps));
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].subject).toMatch(/Annulation/i);
  });

  it('routes BookingRescheduled to the modification email', async () => {
    await eventBus.publish(
      BOOKING_RESCHEDULED,
      bookingRescheduled({
        ...baseProps,
        previousStartsAt: slot.startsAt,
        previousEndsAt: slot.endsAt,
        startsAt: new Date('2026-12-02T09:00:00.000Z'),
        endsAt: new Date('2026-12-02T11:00:00.000Z'),
      }),
    );
    expect(memory.sent).toHaveLength(1);
    expect(memory.sent[0].subject).toMatch(/Modification/i);
  });
});
