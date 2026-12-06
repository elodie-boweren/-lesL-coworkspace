const { prisma } = require('../shared/prisma');
const { createPrismaSpaceRepository } = require('./infrastructure/prismaSpaceRepository');
const { createPrismaEquipmentRepository } = require('./infrastructure/prismaEquipmentRepository');
const { createListSpaces } = require('./application/listSpaces');
const { createGetSpaceDetails } = require('./application/getSpaceDetails');
const { createListEquipment } = require('./application/listEquipment');

function registerCatalog(app, overrides = {}) {
  const spaceRepository = overrides.spaceRepository ?? createPrismaSpaceRepository(prisma);
  const equipmentRepository =
    overrides.equipmentRepository ?? createPrismaEquipmentRepository(prisma);

  app.decorate('catalog', {
    listSpaces: createListSpaces({ spaceRepository }),
    getSpaceDetails: createGetSpaceDetails({ spaceRepository }),
    listEquipment: createListEquipment({ equipmentRepository }),
  });
}

module.exports = { registerCatalog };
