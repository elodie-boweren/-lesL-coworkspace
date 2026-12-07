/**
 * @typedef {object} SpaceRepository
 * @property {(filters: { spaceType?: string, includeArchived?: boolean }) => Promise<import('./space').Space[]>} findAll
 * @property {(id: string) => Promise<import('./space').Space|null>} findById
 *
 * @typedef {object} EquipmentRepository
 * @property {() => Promise<import('./equipment').Equipment[]>} findAll
 */
module.exports = {};
