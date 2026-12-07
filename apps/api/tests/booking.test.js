const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const slot = (start, end) => TimeSlot.create({ start: at(start), end: at(end) });
const withCode = (code) => expect.objectContaining({ code });

const NOW = new Date(at('08:00'));
const OWNER = { memberId: 'member-1' };

const book = (overrides = {}) =>
  Booking.book({
    id: 'booking-1',
    memberId: 'member-1',
    spaceId: 'space-1',
    timeSlot: slot('10:00', '11:00'),
    now: NOW,
    ...overrides,
  });

describe('Booking.book', () => {
  it('creates a confirmed, public booking', () => {
    const booking = book();
    expect(booking.status).toBe(BookingStatus.CONFIRMED);
    expect(booking.visibility).toBe('PUBLIC');
    expect(booking.isActive()).toBe(true);
  });

  it('rejects a slot that starts in the past (BK-02)', () => {
    expect(() => book({ now: new Date(at('10:30')) })).toThrow(withCode('BOOKING_IN_PAST'));
  });

  it('rejects an unknown visibility', () => {
    expect(() => book({ visibility: 'SECRET' })).toThrow(withCode('INVALID_EVENT_VISIBILITY'));
  });
});

describe('Booking#cancel', () => {
  it('lets the owner cancel a future booking', () => {
    const booking = book();
    booking.cancel({ requestedBy: OWNER, now: NOW });
    expect(booking.status).toBe(BookingStatus.CANCELLED);
    expect(booking.isActive()).toBe(false);
  });

  it('lets an admin cancel another member’s booking (BK-06)', () => {
    const booking = book();
    booking.cancel({ requestedBy: { memberId: 'admin-1', isAdmin: true }, now: NOW });
    expect(booking.status).toBe(BookingStatus.CANCELLED);
  });

  it('refuses another member (BK-06)', () => {
    expect(() => book().cancel({ requestedBy: { memberId: 'member-2' }, now: NOW })).toThrow(
      withCode('BOOKING_NOT_OWNED'),
    );
  });

  it('accepts a cancellation exactly 1 h before start', () => {
    expect(() => book().cancel({ requestedBy: OWNER, now: new Date(at('09:00')) })).not.toThrow();
  });

  it.each(['09:30', '10:30'])(
    'refuses a cancellation at %s, less than 1 h before start (BK-07)',
    (time) => {
      expect(() => book().cancel({ requestedBy: OWNER, now: new Date(at(time)) })).toThrow(
        withCode('MODIFICATION_DEADLINE_PASSED'),
      );
    },
  );

  it('refuses to cancel twice', () => {
    const booking = book();
    booking.cancel({ requestedBy: OWNER, now: NOW });
    expect(() => booking.cancel({ requestedBy: OWNER, now: NOW })).toThrow(
      withCode('BOOKING_ALREADY_CANCELLED'),
    );
  });
});

describe('Booking#reschedule', () => {
  it('moves the booking and returns the previous slot', () => {
    const booking = book();
    const previous = booking.timeSlot;

    const result = booking.reschedule({
      timeSlot: slot('14:00', '15:00'),
      requestedBy: OWNER,
      now: NOW,
    });

    expect(booking.timeSlot.equals(slot('14:00', '15:00'))).toBe(true);
    expect(result.previousTimeSlot).toBe(previous);
  });

  it('can move the booking to another space', () => {
    const booking = book();
    booking.reschedule({
      timeSlot: slot('14:00', '15:00'),
      spaceId: 'space-2',
      requestedBy: OWNER,
      now: NOW,
    });
    expect(booking.spaceId).toBe('space-2');
  });

  it('refuses a new slot in the past (BK-02)', () => {
    const booking = book({ timeSlot: slot('15:00', '16:00') });
    expect(() =>
      booking.reschedule({
        timeSlot: slot('09:00', '10:00'),
        requestedBy: OWNER,
        now: new Date(at('09:30')),
      }),
    ).toThrow(withCode('BOOKING_IN_PAST'));
  });

  it('refuses less than 1 h before the current start (BK-07)', () => {
    expect(() =>
      book().reschedule({
        timeSlot: slot('14:00', '15:00'),
        requestedBy: OWNER,
        now: new Date(at('09:30')),
      }),
    ).toThrow(withCode('MODIFICATION_DEADLINE_PASSED'));
  });

  it('refuses another member (BK-06)', () => {
    expect(() =>
      book().reschedule({
        timeSlot: slot('14:00', '15:00'),
        requestedBy: { memberId: 'member-2' },
        now: NOW,
      }),
    ).toThrow(withCode('BOOKING_NOT_OWNED'));
  });

  it('refuses a cancelled booking', () => {
    const booking = book();
    booking.cancel({ requestedBy: OWNER, now: NOW });
    expect(() =>
      booking.reschedule({ timeSlot: slot('14:00', '15:00'), requestedBy: OWNER, now: NOW }),
    ).toThrow(withCode('BOOKING_ALREADY_CANCELLED'));
  });
});
