const { prisma } = require('../shared/prisma');
const { createPrismaSpaceRepository } = require('./infrastructure/prismaSpaceRepository');
const { createPrismaEquipmentRepository } = require('./infrastructure/prismaEquipmentRepository');
const { createLocalSpacePhotoStorage } = require('./infrastructure/localSpacePhotoStorage');
const { createListSpaces } = require('./application/listSpaces');
const { createGetSpaceDetails } = require('./application/getSpaceDetails');
const { createListEquipment } = require('./application/listEquipment');
const { createCreateSpace } = require('./application/createSpace');
const { createUpdateSpace } = require('./application/updateSpace');
const { createArchiveSpace } = require('./application/archiveSpace');
const { createUnarchiveSpace } = require('./application/unarchiveSpace');
const { createSetSpacePhoto } = require('./application/setSpacePhoto');
const { createClearSpacePhoto } = require('./application/clearSpacePhoto');
const { createCreateEquipment } = require('./application/createEquipment');
const { createUpdateEquipment } = require('./application/updateEquipment');
const { createDeleteEquipment } = require('./application/deleteEquipment');
const { createAttachEquipmentToSpace } = require('./application/attachEquipmentToSpace');
const { createDetachEquipmentFromSpace } = require('./application/detachEquipmentFromSpace');

function registerCatalog(app, overrides = {}) {
  const spaceRepository = overrides.spaceRepository ?? createPrismaSpaceRepository(prisma);
  const equipmentRepository =
    overrides.equipmentRepository ?? createPrismaEquipmentRepository(prisma);
  const spacePhotoStorage = overrides.spacePhotoStorage ?? createLocalSpacePhotoStorage();

  const deps = { spaceRepository, equipmentRepository, spacePhotoStorage };

  app.decorate('catalog', {
    listSpaces: createListSpaces(deps),
    getSpaceDetails: createGetSpaceDetails(deps),
    listEquipment: createListEquipment(deps),
    createSpace: createCreateSpace(deps),
    updateSpace: createUpdateSpace(deps),
    archiveSpace: createArchiveSpace(deps),
    unarchiveSpace: createUnarchiveSpace(deps),
    setSpacePhoto: createSetSpacePhoto(deps),
    clearSpacePhoto: createClearSpacePhoto(deps),
    createEquipment: createCreateEquipment(deps),
    updateEquipment: createUpdateEquipment(deps),
    deleteEquipment: createDeleteEquipment(deps),
    attachEquipmentToSpace: createAttachEquipmentToSpace(deps),
    detachEquipmentFromSpace: createDetachEquipmentFromSpace(deps),
    spacePhotoStorage,
  });
}

module.exports = { registerCatalog };
