const { listSpacesQuery, spaceIdParams } = require('./schema');

function toSpaceResponse(space) {
  return {
    id: space.id,
    name: space.name,
    spaceType: space.spaceType,
    capacity: space.capacity.value,
    isArchived: space.isArchived,
    equipment: space.equipment.map((e) => ({ id: e.id, label: e.label })),
  };
}

const spaceResponseSchema = {
  type: 'object',
  required: ['id', 'name', 'spaceType', 'capacity', 'isArchived', 'equipment'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    spaceType: { type: 'string', enum: ['DESK', 'MEETING_ROOM'] },
    capacity: { type: 'integer' },
    isArchived: { type: 'boolean' },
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

async function catalogRoutes(app) {
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/spaces',
    {
      schema: {
        tags: ['Catalog'],
        summary: 'List active spaces',
        security: [{ bearerAuth: [] }],
        querystring: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['DESK', 'MEETING_ROOM'] },
          },
        },
        response: {
          200: {
            type: 'array',
            items: spaceResponseSchema,
          },
        },
      },
    },
    async (request) => {
      const { type } = listSpacesQuery.parse(request.query ?? {});
      const spaces = await app.catalog.listSpaces({ spaceType: type });
      return spaces.map(toSpaceResponse);
    },
  );

  app.get(
    '/spaces/:id',
    {
      schema: {
        tags: ['Catalog'],
        summary: 'Space details by id',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string', format: 'uuid' },
          },
        },
        response: {
          200: spaceResponseSchema,
        },
      },
    },
    async (request) => {
      const { id } = spaceIdParams.parse(request.params);
      return toSpaceResponse(await app.catalog.getSpaceDetails({ spaceId: id }));
    },
  );

  app.get(
    '/equipment',
    {
      schema: {
        tags: ['Catalog'],
        summary: 'List equipment catalog labels',
        security: [{ bearerAuth: [] }],
        response: {
          200: {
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
      },
    },
    async () => {
      const equipment = await app.catalog.listEquipment();
      return equipment.map((e) => ({ id: e.id, label: e.label }));
    },
  );
}

module.exports = catalogRoutes;
