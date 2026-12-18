const { createBookingBody, bookingIdParams, rescheduleBookingBody } = require('./schema');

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
    startsAt: item.startsAt.toISOString(),
    endsAt: item.endsAt.toISOString(),
    status: item.status,
    visibility: item.visibility,
    title: item.title,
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
                startsAt: { type: 'string' },
                endsAt: { type: 'string' },
                status: { type: 'string' },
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
      });
      return reply.code(201).send(toBookingResponse(booking));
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
