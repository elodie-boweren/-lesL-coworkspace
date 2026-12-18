const {
  createCancelFutureBookingsForMember,
} = require('../src/booking/application/cancelFutureBookingsForMember');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');
const { BOOKING_CANCELLED } = require('../src/booking/domain/events');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('12:00'));
const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('cancelFutureBookingsForMember', () => {
  it('cancels future confirmed bookings and leaves past/ongoing ones', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    const published = [];

    await bookingRepository.save(
      Booking.book({
        id: 'past-1',
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('09:00'), end: at('10:00') }),
        now: new Date(at('08:00')),
      }),
    );
    await bookingRepository.save(
      Booking.book({
        id: 'ongoing-1',
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('11:00'), end: at('13:00') }),
        now: new Date(at('08:00')),
      }),
    );
    await bookingRepository.save(
      Booking.book({
        id: 'future-1',
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('15:00'), end: at('16:00') }),
        now: new Date(at('08:00')),
      }),
    );

    const cancelFutureBookingsForMember = createCancelFutureBookingsForMember({
      bookingRepository,
      memberDirectory: {
        async findById(id) {
          if (id !== MEMBER_ID) return null;
          return {
            id: MEMBER_ID,
            email: 'member@cowork.local',
            firstName: 'Camille',
            lastName: 'Durand',
          };
        },
      },
      spaceDirectory: {
        async findById(id) {
          if (id !== SPACE_ID) return null;
          return { id: SPACE_ID, name: 'Salle Ada', isArchived: false };
        },
      },
      eventBus: {
        async publish(eventName, event) {
          published.push({ eventName, event });
        },
      },
      now: () => NOW,
    });

    const result = await cancelFutureBookingsForMember({ memberId: MEMBER_ID });

    expect(result.cancelledCount).toBe(1);
    expect((await bookingRepository.findById('past-1')).status).toBe(BookingStatus.CONFIRMED);
    expect((await bookingRepository.findById('ongoing-1')).status).toBe(BookingStatus.CONFIRMED);
    expect((await bookingRepository.findById('future-1')).status).toBe(BookingStatus.CANCELLED);
    expect(published).toEqual([
      expect.objectContaining({
        eventName: BOOKING_CANCELLED,
        event: expect.objectContaining({
          bookingId: 'future-1',
          email: 'member@cowork.local',
          spaceName: 'Salle Ada',
        }),
      }),
    ]);
  });
});
