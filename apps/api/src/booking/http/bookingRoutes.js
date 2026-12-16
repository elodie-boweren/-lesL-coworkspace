const { createBookingBody } = require('./schema');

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

async function bookingRoutes(app) {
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
}

module.exports = bookingRoutes;
