function createListSpaces({ spaceRepository }) {
  return async function listSpaces({ spaceType, includeArchived = false } = {}) {
    return spaceRepository.findAll({ spaceType, includeArchived });
  };
}
module.exports = { createListSpaces };
