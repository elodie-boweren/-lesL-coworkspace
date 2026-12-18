const { prisma } = require('../shared/prisma');
const { createPrismaBookingRepository } = require('./infrastructure/prismaBookingRepository');
const {
  createPrismaBookingInviteeRepository,
} = require('./infrastructure/prismaBookingInviteeRepository');
const {
  createInMemoryBookingInviteeRepository,
} = require('./infrastructure/inMemoryBookingInviteeRepository');
const {
  createPrismaMemberRepository,
} = require('../identity/infrastructure/prismaMemberRepository');
const { createPrismaSpaceRepository } = require('../catalog/infrastructure/prismaSpaceRepository');
const { createBookSpace } = require('./application/bookSpace');
const { createBookRecurringSlot } = require('./application/bookRecurringSlot');
const { createCancelBooking } = require('./application/cancelBooking');
const {
  createCancelFutureBookingsForMember,
} = require('./application/cancelFutureBookingsForMember');
const { createRescheduleBooking } = require('./application/rescheduleBooking');
const { createListMyBookings } = require('./application/listMyBookings');
const { createListSpaceOccupancy } = require('./application/listSpaceOccupancy');
const { createGetWeeklyAvailability } = require('./application/getWeeklyAvailability');
const { createSendBookingReminders } = require('./application/sendBookingReminders');
const { createInviteMeetingAttendees } = require('./application/meetingInvitations');
const { createPrismaReminderLog } = require('../notification/infrastructure/prismaReminderLog');

function createMemberDirectory(memberRepository) {
  return {
    async findById(id) {
      const member = await memberRepository.findById(id);
      if (!member) return null;
      return {
        id: member.id,
        email: member.email.value,
        firstName: member.firstName,
        lastName: member.lastName,
        accountStatus: member.accountStatus,
      };
    },
  };
}

function createSpaceDirectory(spaceRepository) {
  return {
    async findById(id) {
      const space = await spaceRepository.findById(id);
      if (!space) return null;
      return {
        id: space.id,
        name: space.name,
        isArchived: space.isArchived,
        spaceType: space.spaceType,
      };
    },
  };
}

function registerBooking(app, { eventBus, ...overrides } = {}) {
  const bookingRepository = overrides.bookingRepository ?? createPrismaBookingRepository(prisma);
  const inviteeRepository =
    overrides.inviteeRepository ??
    (overrides.bookingRepository
      ? createInMemoryBookingInviteeRepository()
      : createPrismaBookingInviteeRepository(prisma));
  const memberDirectory =
    overrides.memberDirectory ??
    createMemberDirectory(overrides.memberRepository ?? createPrismaMemberRepository(prisma));
  const spaceDirectory =
    overrides.spaceDirectory ??
    createSpaceDirectory(overrides.spaceRepository ?? createPrismaSpaceRepository(prisma));
  const now = overrides.now ?? (() => new Date());
  const bus = eventBus ?? app.eventBus;

  const deps = {
    bookingRepository,
    inviteeRepository,
    memberDirectory,
    spaceDirectory,
    eventBus: bus,
    now,
  };

  app.decorate('booking', {
    bookSpace: createBookSpace({
      ...deps,
      idGenerator: overrides.idGenerator,
    }),
    bookRecurringSlot: createBookRecurringSlot({
      ...deps,
      idGenerator: overrides.idGenerator,
    }),
    cancelBooking: createCancelBooking(deps),
    cancelFutureBookingsForMember: createCancelFutureBookingsForMember({
      ...deps,
      logger: app.log,
    }),
    rescheduleBooking: createRescheduleBooking(deps),
    inviteMeetingAttendees: createInviteMeetingAttendees(deps),
    listMyBookings: createListMyBookings({
      bookingRepository,
      spaceDirectory,
      inviteeRepository,
    }),
    listSpaceOccupancy: createListSpaceOccupancy({
      bookingRepository,
      now,
    }),
    getWeeklyAvailability: createGetWeeklyAvailability({
      bookingRepository,
      spaceDirectory,
    }),
    sendBookingReminders: createSendBookingReminders({
      bookingRepository,
      memberDirectory,
      spaceDirectory,
      emailSender: overrides.emailSender ?? app.emailSender,
      reminderLog: overrides.reminderLog ?? createPrismaReminderLog(prisma),
      now,
      logger: app.log,
    }),
  });
}

module.exports = { registerBooking };
