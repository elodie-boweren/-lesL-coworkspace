const { prisma } = require('../shared/prisma');
const { createPrismaSpaceRepository } = require('./infrastructure/prismaSpaceRepository');
const { createPrismaEquipmentRepository } = require('./infrastructure/prismaEquipmentRepository');
const { createListSpaces } = require('./application/listSpaces');
const { createGetSpaceDetails } = require('./application/getSpaceDetails');
const { createListEquipment } = require('./application/listEquipment');
const { createCreateSpace } = require('./application/createSpace');
const { createUpdateSpace } = require('./application/updateSpace');
const { createArchiveSpace } = require('./application/archiveSpace');
const { createCreateEquipment } = require('./application/createEquipment');
const { createUpdateEquipment } = require('./application/updateEquipment');
const { createDeleteEquipment } = require('./application/deleteEquipment');
const { createAttachEquipmentToSpace } = require('./application/attachEquipmentToSpace');
const { createDetachEquipmentFromSpace } = require('./application/detachEquipmentFromSpace');

function registerCatalog(app, overrides = {}) {
  const spaceRepository = overrides.spaceRepository ?? createPrismaSpaceRepository(prisma);
  const equipmentRepository =
    overrides.equipmentRepository ?? createPrismaEquipmentRepository(prisma);

  const deps = { spaceRepository, equipmentRepository };

  app.decorate('catalog', {
    listSpaces: createListSpaces(deps),
    getSpaceDetails: createGetSpaceDetails(deps),
    listEquipment: createListEquipment(deps),
    createSpace: createCreateSpace(deps),
    updateSpace: createUpdateSpace(deps),
    archiveSpace: createArchiveSpace(deps),
    createEquipment: createCreateEquipment(deps),
    updateEquipment: createUpdateEquipment(deps),
    deleteEquipment: createDeleteEquipment(deps),
    attachEquipmentToSpace: createAttachEquipmentToSpace(deps),
    detachEquipmentFromSpace: createDetachEquipmentFromSpace(deps),
  });
}

module.exports = { registerCatalog };
