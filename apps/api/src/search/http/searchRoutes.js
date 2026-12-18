const { searchQuery } = require('./schema');

function toSpaceHit(space) {
  return {
    id: space.id,
    name: space.name,
    spaceType: space.spaceType,
    capacity: space.capacity.value,
    isArchived: space.isArchived,
    photoUrl: space.photoUrl,
    equipment: space.equipment.map((e) => ({ id: e.id, label: e.label })),
  };
}

function toBookingHit(item) {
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

const spaceHitSchema = {
  type: 'object',
  required: ['id', 'name', 'spaceType', 'capacity', 'isArchived', 'photoUrl', 'equipment'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    spaceType: { type: 'string', enum: ['DESK', 'MEETING_ROOM'] },
    capacity: { type: 'integer' },
    isArchived: { type: 'boolean' },
    photoUrl: { type: ['string', 'null'] },
    equipment: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          label: { type: 'string' },
        },
      },
    },
  },
};

const bookingHitSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    memberId: { type: 'string' },
    spaceId: { type: 'string' },
    spaceName: { type: ['string', 'null'] },
    startsAt: { type: 'string' },
    endsAt: { type: 'string' },
    status: { type: 'string' },
    visibility: { type: 'string' },
    title: { type: ['string', 'null'] },
  },
};

async function searchRoutes(app) {
  app.get(
    '/search',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['Search'],
        summary: 'Global search across spaces and my bookings',
        security: [{ bearerAuth: [] }],
        querystring: {
          type: 'object',
          required: ['q'],
          properties: {
            q: { type: 'string', minLength: 1, maxLength: 80 },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['query', 'spaces', 'bookings'],
            properties: {
              query: { type: 'string' },
              spaces: { type: 'array', items: spaceHitSchema },
              bookings: { type: 'array', items: bookingHitSchema },
            },
          },
        },
      },
    },
    async (request) => {
      const { q } = searchQuery.parse(request.query ?? {});
      const result = await app.search.globalSearch({
        q,
        memberId: request.user.sub,
        includeArchived: request.user.role === 'ADMIN',
      });

      return {
        query: result.query,
        spaces: result.spaces.map(toSpaceHit),
        bookings: result.bookings.map(toBookingHit),
      };
    },
  );
}

module.exports = searchRoutes;
