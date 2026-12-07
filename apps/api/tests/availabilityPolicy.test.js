const { AvailabilityPolicy } = require('../src/booking/domain/availabilityPolicy');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');

const at = (time) => `2027-03-15T${time}:00+01:00`;
const slot = (start, end) => TimeSlot.create({ start: at(start), end: at(end) });
const withCode = (code) => expect.objectContaining({ code });

const candidate = Booking.book({
  id: 'new',
  memberId: 'member-1',
  spaceId: 'space-1',
  timeSlot: slot('10:00', '11:00'),
  now: new Date(at('08:00')),
});

const existing = ({
  id = 'other',
  memberId = 'member-2',
  spaceId = 'space-1',
  start,
  end,
  status = BookingStatus.CONFIRMED,
}) => new Booking({ id, memberId, spaceId, timeSlot: slot(start, end), status });

describe('AvailabilityPolicy.assertAvailable', () => {
  it('passes when nothing overlaps (back-to-back is allowed)', () => {
    const bookings = [
      existing({ start: '11:00', end: '12:00' }),
      existing({ start: '09:00', end: '10:00' }),
    ];
    expect(() => AvailabilityPolicy.assertAvailable(candidate, bookings)).not.toThrow();
  });

  it('rejects an overlap on the same space (BK-03)', () => {
    const bookings = [existing({ start: '10:30', end: '11:30' })];
    expect(() => AvailabilityPolicy.assertAvailable(candidate, bookings)).toThrow(
      withCode('SLOT_ALREADY_BOOKED'),
    );
  });

  it('ignores overlaps on another space for another member', () => {
    const bookings = [existing({ spaceId: 'space-2', start: '10:00', end: '11:00' })];
    expect(() => AvailabilityPolicy.assertAvailable(candidate, bookings)).not.toThrow();
  });

  it('ignores cancelled bookings', () => {
    const bookings = [existing({ start: '10:00', end: '11:00', status: BookingStatus.CANCELLED })];
    expect(() => AvailabilityPolicy.assertAvailable(candidate, bookings)).not.toThrow();
  });

  it('rejects a member who already has an overlapping booking elsewhere (BK-11)', () => {
    const bookings = [
      existing({ memberId: 'member-1', spaceId: 'space-2', start: '10:30', end: '11:30' }),
    ];
    expect(() => AvailabilityPolicy.assertAvailable(candidate, bookings)).toThrow(
      withCode('MEMBER_ALREADY_BOOKED'),
    );
  });

  it('ignores the booking itself when rescheduling (BK-08)', () => {
    const bookings = [existing({ id: 'new', memberId: 'member-1', start: '09:30', end: '10:30' })];
    expect(() => AvailabilityPolicy.assertAvailable(candidate, bookings)).not.toThrow();
  });
});
