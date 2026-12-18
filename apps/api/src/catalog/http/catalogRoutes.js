const {
  listSpacesQuery,
  spaceIdParams,
  equipmentIdParams,
  spaceEquipmentParams,
  createSpaceBody,
  updateSpaceBody,
  createEquipmentBody,
  updateEquipmentBody,
  attachEquipmentBody,
} = require('./schema');

function toSpaceResponse(space) {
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

function toEquipmentResponse(equipment) {
  return { id: equipment.id, label: equipment.label };
}

const spaceResponseSchema = {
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

const equipmentResponseSchema = {
  type: 'object',
  required: ['id', 'label'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    label: { type: 'string' },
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
            includeArchived: { type: 'string', enum: ['true', 'false'] },
          },
        },
        response: {
          200: { type: 'array', items: spaceResponseSchema },
        },
      },
    },
    async (request) => {
      const { type, includeArchived } = listSpacesQuery.parse(request.query ?? {});
      const spaces = await app.catalog.listSpaces({
        spaceType: type,
        includeArchived: includeArchived === true && request.user.role === 'ADMIN',
      });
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
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { id } = spaceIdParams.parse(request.params);
      return toSpaceResponse(await app.catalog.getSpaceDetails({ spaceId: id }));
    },
  );

  app.post(
    '/spaces',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Create a space (admin)',
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['name', 'spaceType'],
          properties: {
            name: { type: 'string' },
            spaceType: { type: 'string', enum: ['DESK', 'MEETING_ROOM'] },
            capacity: { type: 'integer' },
            equipmentIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
          },
        },
        response: { 201: spaceResponseSchema },
      },
    },
    async (request, reply) => {
      const body = createSpaceBody.parse(request.body ?? {});
      const space = await app.catalog.createSpace(body);
      return reply.code(201).send(toSpaceResponse(space));
    },
  );

  app.patch(
    '/spaces/:id',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Update a space (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            capacity: { type: 'integer' },
          },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { id } = spaceIdParams.parse(request.params);
      const body = updateSpaceBody.parse(request.body ?? {});
      return toSpaceResponse(await app.catalog.updateSpace({ spaceId: id, ...body }));
    },
  );

  app.post(
    '/spaces/:id/photo',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Upload or replace a space photo (admin)',
        security: [{ bearerAuth: [] }],
        consumes: ['multipart/form-data'],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { InvalidSpacePhotoError } = require('../domain/errors');
      const { id } = spaceIdParams.parse(request.params);
      const file = await request.file({ limits: { fileSize: 5 * 1024 * 1024 } });
      if (!file) throw new InvalidSpacePhotoError();
      const space = await app.catalog.setSpacePhoto({
        spaceId: id,
        mimeType: file.mimetype,
        stream: file.file,
      });
      return toSpaceResponse(space);
    },
  );

  app.delete(
    '/spaces/:id/photo',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Remove a space photo (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { id } = spaceIdParams.parse(request.params);
      return toSpaceResponse(await app.catalog.clearSpacePhoto({ spaceId: id }));
    },
  );

  app.post(
    '/spaces/:id/archive',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Archive a space (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { id } = spaceIdParams.parse(request.params);
      return toSpaceResponse(await app.catalog.archiveSpace({ spaceId: id }));
    },
  );

  app.post(
    '/spaces/:id/unarchive',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Restore an archived space (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { id } = spaceIdParams.parse(request.params);
      return toSpaceResponse(await app.catalog.unarchiveSpace({ spaceId: id }));
    },
  );

  app.post(
    '/spaces/:id/equipment',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Attach equipment to a space (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          required: ['equipmentId'],
          properties: { equipmentId: { type: 'string', format: 'uuid' } },
        },
        response: { 201: spaceResponseSchema },
      },
    },
    async (request, reply) => {
      const { id } = spaceIdParams.parse(request.params);
      const { equipmentId } = attachEquipmentBody.parse(request.body ?? {});
      const space = await app.catalog.attachEquipmentToSpace({ spaceId: id, equipmentId });
      return reply.code(201).send(toSpaceResponse(space));
    },
  );

  app.delete(
    '/spaces/:id/equipment/:equipmentId',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Detach equipment from a space (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id', 'equipmentId'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            equipmentId: { type: 'string', format: 'uuid' },
          },
        },
        response: { 200: spaceResponseSchema },
      },
    },
    async (request) => {
      const { id, equipmentId } = spaceEquipmentParams.parse(request.params);
      return toSpaceResponse(
        await app.catalog.detachEquipmentFromSpace({ spaceId: id, equipmentId }),
      );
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
          200: { type: 'array', items: equipmentResponseSchema },
        },
      },
    },
    async () => {
      const equipment = await app.catalog.listEquipment();
      return equipment.map(toEquipmentResponse);
    },
  );

  app.post(
    '/equipment',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Create equipment (admin)',
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['label'],
          properties: { label: { type: 'string' } },
        },
        response: { 201: equipmentResponseSchema },
      },
    },
    async (request, reply) => {
      const body = createEquipmentBody.parse(request.body ?? {});
      const equipment = await app.catalog.createEquipment(body);
      return reply.code(201).send(toEquipmentResponse(equipment));
    },
  );

  app.patch(
    '/equipment/:id',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Rename equipment (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          required: ['label'],
          properties: { label: { type: 'string' } },
        },
        response: { 200: equipmentResponseSchema },
      },
    },
    async (request) => {
      const { id } = equipmentIdParams.parse(request.params);
      const body = updateEquipmentBody.parse(request.body ?? {});
      return toEquipmentResponse(await app.catalog.updateEquipment({ equipmentId: id, ...body }));
    },
  );

  app.delete(
    '/equipment/:id',
    {
      onRequest: [app.requireAdmin],
      schema: {
        tags: ['Catalog', 'Admin'],
        summary: 'Delete unused equipment (admin)',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = equipmentIdParams.parse(request.params);
      await app.catalog.deleteEquipment({ equipmentId: id });
      return reply.code(204).send();
    },
  );
}

module.exports = catalogRoutes;
