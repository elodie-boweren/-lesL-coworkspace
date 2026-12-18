const { z } = require('zod');
const {
  createBookingBody,
  createRecurringBookingBody,
  inviteMeetingBody,
  bookingIdParams,
  rescheduleBookingBody,
  weeklyAvailabilityQuery,
} = require('./schema');

const memberIdParams = z.object({
  id: z.uuid({ error: 'Identifiant de membre invalide.' }),
});

function toBookingResponse(booking) {
  return {
    id: booking.id,
    memberId: booking.memberId,
    spaceId: booking.spaceId,
    startsAt: booking.timeSlot.start.toISOString(),
    endsAt: booking.timeSlot.end.toISOString(),
    status: booking.status,
    visibility: booking.visibility,
    title: booking.title,
  };
}

function requestedByFromUser(user) {
  return {
    memberId: user.sub,
    isAdmin: user.role === 'ADMIN',
  };
}

function toListedBookingResponse(item) {
  return {
    id: item.id,
    memberId: item.memberId,
    spaceId: item.spaceId,
    spaceName: item.spaceName,
    spaceType: item.spaceType ?? null,
    startsAt: item.startsAt.toISOString(),
    endsAt: item.endsAt.toISOString(),
    status: item.status,
    visibility: item.visibility,
    title: item.title,
    inviteeIds: item.inviteeIds ?? [],
  };
}

async function bookingRoutes(app) {
  app.get(
    '/bookings',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'List my bookings',
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                memberId: { type: 'string' },
                spaceId: { type: 'string' },
                spaceName: { type: ['string', 'null'] },
                spaceType: { type: ['string', 'null'] },
                startsAt: { type: 'string' },
                endsAt: { type: 'string' },
                status: { type: 'string' },
                visibility: { type: 'string' },
                title: { type: ['string', 'null'] },
                inviteeIds: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    async (request) => {
      const bookings = await app.booking.listMyBookings({ memberId: request.user.sub });
      return bookings.map(toListedBookingResponse);
    },
  );

  app.get(
    '/admin/members/:id/bookings',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'List one member’s bookings (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
      },
    },
    async (request) => {
      const { id } = memberIdParams.parse(request.params);
      await app.identity.getMember({ memberId: id });
      const bookings = await app.booking.listMyBookings({ memberId: id });
      return bookings.map(toListedBookingResponse);
    },
  );

  app.get(
    '/occupancy',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Live space occupancy for the floor plan (no member identity)',
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              required: ['spaceId', 'status', 'startsAt', 'endsAt'],
              properties: {
                spaceId: { type: 'string' },
                status: { type: 'string', enum: ['BUSY', 'SOON'] },
                startsAt: { type: 'string' },
                endsAt: { type: 'string' },
              },
            },
          },
        },
      },
    },
    async () => {
      const items = await app.booking.listSpaceOccupancy();
      return items.map((item) => ({
        spaceId: item.spaceId,
        status: item.status,
        startsAt: item.startsAt.toISOString(),
        endsAt: item.endsAt.toISOString(),
      }));
    },
  );

  app.get(
    '/availability/week',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Weekly availability for one space (Mon–Sat, privacy-safe)',
        security: [{ bearerAuth: [] }],
        querystring: {
          type: 'object',
          required: ['spaceId', 'weekStart'],
          properties: {
            spaceId: { type: 'string', format: 'uuid' },
            weekStart: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['spaceId', 'weekStart', 'weekEnd', 'slots'],
            properties: {
              spaceId: { type: 'string' },
              weekStart: { type: 'string' },
              weekEnd: { type: 'string' },
              slots: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['startsAt', 'endsAt', 'kind'],
                  properties: {
                    startsAt: { type: 'string' },
                    endsAt: { type: 'string' },
                    kind: { type: 'string', enum: ['BUSY', 'MINE'] },
                  },
                },
              },
            },
          },
        },
      },
    },
    async (request) => {
      const query = weeklyAvailabilityQuery.parse(request.query ?? {});
      const result = await app.booking.getWeeklyAvailability({
        spaceId: query.spaceId,
        weekStart: query.weekStart,
        memberId: request.user.sub,
      });
      return {
        spaceId: result.spaceId,
        weekStart: result.weekStart,
        weekEnd: result.weekEnd,
        slots: result.slots.map((slot) => ({
          startsAt: slot.startsAt.toISOString(),
          endsAt: slot.endsAt.toISOString(),
          kind: slot.kind,
        })),
      };
    },
  );

  app.post(
    '/bookings',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Book a space for a time slot',
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['spaceId', 'startsAt', 'endsAt'],
          properties: {
            spaceId: { type: 'string', format: 'uuid' },
            startsAt: { type: 'string', format: 'date-time' },
            endsAt: { type: 'string', format: 'date-time' },
            visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'] },
            inviteeIds: {
              type: 'array',
              items: { type: 'string', format: 'uuid' },
              maxItems: 20,
            },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              memberId: { type: 'string' },
              spaceId: { type: 'string' },
              startsAt: { type: 'string' },
              endsAt: { type: 'string' },
              status: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const body = createBookingBody.parse(request.body ?? {});
      const booking = await app.booking.bookSpace({
        memberId: request.user.sub,
        spaceId: body.spaceId,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
        visibility: body.visibility,
        inviteeIds: body.inviteeIds,
      });
      return reply.code(201).send(toBookingResponse(booking));
    },
  );

  app.post(
    '/bookings/:id/invitations',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Email meeting invitations for a room booking (no attendee bookings)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          required: ['inviteeIds'],
          properties: {
            inviteeIds: {
              type: 'array',
              items: { type: 'string', format: 'uuid' },
              minItems: 1,
              maxItems: 20,
            },
          },
        },
      },
    },
    async (request) => {
      const { id } = bookingIdParams.parse(request.params);
      const body = inviteMeetingBody.parse(request.body ?? {});
      return app.booking.inviteMeetingAttendees({
        bookingId: id,
        organizerId: request.user.sub,
        inviteeIds: body.inviteeIds,
      });
    },
  );

  app.post(
    '/bookings/recurring',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Create a recurring booking series (BK-09: conflicts reported, not fatal)',
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['spaceId', 'frequency', 'slotStart', 'slotEnd', 'startDate', 'endDate'],
          properties: {
            spaceId: { type: 'string', format: 'uuid' },
            frequency: { type: 'string', enum: ['DAILY', 'WEEKLY', 'MONTHLY'] },
            weekday: { type: 'integer', minimum: 1, maximum: 7 },
            slotStart: { type: 'string', pattern: '^([01]\\d|2[0-3]):([0-5]\\d)$' },
            slotEnd: { type: 'string', pattern: '^([01]\\d|2[0-3]):([0-5]\\d)$' },
            startDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
            endDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
          },
        },
      },
    },
    async (request, reply) => {
      const body = createRecurringBookingBody.parse(request.body ?? {});
      const result = await app.booking.bookRecurringSlot({
        memberId: request.user.sub,
        spaceId: body.spaceId,
        frequency: body.frequency,
        weekday: body.weekday,
        slotStart: body.slotStart,
        slotEnd: body.slotEnd,
        startDate: body.startDate,
        endDate: body.endDate,
        visibility: body.visibility,
      });
      return reply.code(201).send({
        recurringBookingId: result.recurringBookingId,
        created: result.created.map(toBookingResponse),
        conflicts: result.conflicts,
      });
    },
  );

  app.delete(
    '/bookings/:id',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Cancel a booking',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              status: { type: 'string' },
            },
          },
        },
      },
    },
    async (request) => {
      const { id } = bookingIdParams.parse(request.params);
      const booking = await app.booking.cancelBooking({
        bookingId: id,
        requestedBy: requestedByFromUser(request.user),
      });
      return toBookingResponse(booking);
    },
  );

  app.patch(
    '/bookings/:id',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Booking'],
        summary: 'Reschedule a booking',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          required: ['startsAt', 'endsAt'],
          properties: {
            startsAt: { type: 'string', format: 'date-time' },
            endsAt: { type: 'string', format: 'date-time' },
            spaceId: { type: 'string', format: 'uuid' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              spaceId: { type: 'string' },
              startsAt: { type: 'string' },
              endsAt: { type: 'string' },
              status: { type: 'string' },
            },
          },
        },
      },
    },
    async (request) => {
      const { id } = bookingIdParams.parse(request.params);
      const body = rescheduleBookingBody.parse(request.body ?? {});
      const booking = await app.booking.rescheduleBooking({
        bookingId: id,
        requestedBy: requestedByFromUser(request.user),
        startsAt: body.startsAt,
        endsAt: body.endsAt,
        spaceId: body.spaceId,
      });
      return toBookingResponse(booking);
    },
  );
}

module.exports = bookingRoutes;
