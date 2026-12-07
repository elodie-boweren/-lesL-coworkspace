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

async function catalogRoutes(app) {
  app.addHook('onRequest', app.authenticate);

  app.get('/spaces', async (request) => {
    const { type } = listSpacesQuery.parse(request.query ?? {});
    const spaces = await app.catalog.listSpaces({ spaceType: type });
    return spaces.map(toSpaceResponse);
  });

  app.get('/spaces/:id', async (request) => {
    const { id } = spaceIdParams.parse(request.params);
    return toSpaceResponse(await app.catalog.getSpaceDetails({ spaceId: id }));
  });

  app.get('/equipment', async () => {
    const equipment = await app.catalog.listEquipment();
    return equipment.map((e) => ({ id: e.id, label: e.label }));
  });
}

module.exports = catalogRoutes;
