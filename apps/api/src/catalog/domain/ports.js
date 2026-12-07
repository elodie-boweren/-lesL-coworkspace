/**
 * @typedef {object} SpaceRepository
 * @property {(filters: { spaceType?: string, includeArchived?: boolean }) => Promise<import('./space').Space[]>} findAll
 * @property {(id: string) => Promise<import('./space').Space|null>} findById
 * @property {(name: string) => Promise<import('./space').Space|null>} findByName
 * @property {(space: import('./space').Space) => Promise<void>} create
 * @property {(space: import('./space').Space) => Promise<void>} update
 * @property {(spaceId: string, equipmentId: string) => Promise<void>} attachEquipment
 * @property {(spaceId: string, equipmentId: string) => Promise<void>} detachEquipment
 *
 * @typedef {object} EquipmentRepository
 * @property {() => Promise<import('./equipment').Equipment[]>} findAll
 * @property {(id: string) => Promise<import('./equipment').Equipment|null>} findById
 * @property {(label: string) => Promise<import('./equipment').Equipment|null>} findByLabel
 * @property {(equipment: import('./equipment').Equipment) => Promise<void>} create
 * @property {(equipment: import('./equipment').Equipment) => Promise<void>} update
 * @property {(id: string) => Promise<void>} delete
 * @property {(id: string) => Promise<boolean>} isAttachedToAnySpace
 */

module.exports = {};
