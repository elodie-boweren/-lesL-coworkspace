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
    equipment: space.equipment.map((e) => ({ id: e.id, label: e.label })),
  };
}

function toEquipmentResponse(equipment) {
  return { id: equipment.id, label: equipment.label };
}

async function catalogRoutes(app) {
  app.addHook('onRequest', app.authenticate);

  // ─── Spaces (read: any authenticated member) ─────────────────────────────

  app.get('/spaces', async (request) => {
    const { type, includeArchived } = listSpacesQuery.parse(request.query ?? {});
    const spaces = await app.catalog.listSpaces({
      spaceType: type,
      includeArchived: includeArchived === true && request.user.role === 'ADMIN',
    });
    return spaces.map(toSpaceResponse);
  });

  app.get('/spaces/:id', async (request) => {
    const { id } = spaceIdParams.parse(request.params);
    return toSpaceResponse(await app.catalog.getSpaceDetails({ spaceId: id }));
  });

  // ─── Spaces (write: admin) ───────────────────────────────────────────────

  app.post('/spaces', { onRequest: [app.requireAdmin] }, async (request, reply) => {
    const body = createSpaceBody.parse(request.body ?? {});
    const space = await app.catalog.createSpace(body);
    return reply.code(201).send(toSpaceResponse(space));
  });

  app.patch('/spaces/:id', { onRequest: [app.requireAdmin] }, async (request) => {
    const { id } = spaceIdParams.parse(request.params);
    const body = updateSpaceBody.parse(request.body ?? {});
    return toSpaceResponse(await app.catalog.updateSpace({ spaceId: id, ...body }));
  });

  app.post('/spaces/:id/archive', { onRequest: [app.requireAdmin] }, async (request) => {
    const { id } = spaceIdParams.parse(request.params);
    return toSpaceResponse(await app.catalog.archiveSpace({ spaceId: id }));
  });

  app.post('/spaces/:id/equipment', { onRequest: [app.requireAdmin] }, async (request, reply) => {
    const { id } = spaceIdParams.parse(request.params);
    const { equipmentId } = attachEquipmentBody.parse(request.body ?? {});
    const space = await app.catalog.attachEquipmentToSpace({ spaceId: id, equipmentId });
    return reply.code(201).send(toSpaceResponse(space));
  });

  app.delete(
    '/spaces/:id/equipment/:equipmentId',
    { onRequest: [app.requireAdmin] },
    async (request) => {
      const { id, equipmentId } = spaceEquipmentParams.parse(request.params);
      return toSpaceResponse(
        await app.catalog.detachEquipmentFromSpace({ spaceId: id, equipmentId }),
      );
    },
  );

  // ─── Equipment ───────────────────────────────────────────────────────────

  app.get('/equipment', async () => {
    const equipment = await app.catalog.listEquipment();
    return equipment.map(toEquipmentResponse);
  });

  app.post('/equipment', { onRequest: [app.requireAdmin] }, async (request, reply) => {
    const body = createEquipmentBody.parse(request.body ?? {});
    const equipment = await app.catalog.createEquipment(body);
    return reply.code(201).send(toEquipmentResponse(equipment));
  });

  app.patch('/equipment/:id', { onRequest: [app.requireAdmin] }, async (request) => {
    const { id } = equipmentIdParams.parse(request.params);
    const body = updateEquipmentBody.parse(request.body ?? {});
    return toEquipmentResponse(await app.catalog.updateEquipment({ equipmentId: id, ...body }));
  });

  app.delete('/equipment/:id', { onRequest: [app.requireAdmin] }, async (request, reply) => {
    const { id } = equipmentIdParams.parse(request.params);
    await app.catalog.deleteEquipment({ equipmentId: id });
    return reply.code(204).send();
  });
}

module.exports = catalogRoutes;
