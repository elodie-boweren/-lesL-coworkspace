const { buildApp } = require('../src/app');
const { Space } = require('../src/catalog/domain/space');
const { Equipment } = require('../src/catalog/domain/equipment');
const {
  createInMemorySpaceRepository,
} = require('../src/catalog/infrastructure/inMemorySpaceRepository');

const ROOM_ID = '7b0c5d2e-1f4a-4c8e-9a1b-2c3d4e5f6a7b';
const EQUIPMENT_ID = '11111111-1111-4111-8111-111111111111';

/** Minimal equipment repo for HTTP specs until colleagues add the real in-memory adapter. */
function createMemoryEquipmentRepo(initial = []) {
  const items = new Map(initial.map((e) => [e.id, e]));
  const attached = new Set();
  return {
    async findAll() {
      return [...items.values()];
    },
    async findById(id) {
      return items.get(id) ?? null;
    },
    async findByLabel(label) {
      return [...items.values()].find((e) => e.label === label) ?? null;
    },
    async create(equipment) {
      items.set(equipment.id, equipment);
    },
    async update(equipment) {
      items.set(equipment.id, equipment);
    },
    async delete(id) {
      items.delete(id);
      attached.delete(id);
    },
    async isAttachedToAnySpace(id) {
      return attached.has(id);
    },
    markAttached(id) {
      attached.add(id);
    },
    markDetached(id) {
      attached.delete(id);
    },
  };
}

describe('catalog admin routes (acceptance SC-A05 … SC-A14)', () => {
  let app;
  let memberToken;
  let adminToken;

  beforeAll(async () => {
    const room = Space.create({
      id: ROOM_ID,
      name: 'Salle Ada',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });
    const equipmentRepository = createMemoryEquipmentRepo([
      new Equipment({ id: EQUIPMENT_ID, label: 'Vidéoprojecteur' }),
    ]);
    const spaceRepository = createInMemorySpaceRepository([room], equipmentRepository);

    app = buildApp({
      catalog: { spaceRepository, equipmentRepository },
    });
    await app.ready();
    memberToken = app.jwt.sign({ sub: 'member-1', role: 'MEMBER' });
    adminToken = app.jwt.sign({ sub: 'admin-1', role: 'ADMIN' });
  });

  afterAll(() => app.close());

  it('SC-A04: GET /equipment lists catalog labels', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/equipment',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([
      expect.objectContaining({ id: EQUIPMENT_ID, label: 'Vidéoprojecteur' }),
    ]);
  });

  it('SC-A05: POST /spaces returns 403 for a member', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/spaces',
      headers: { authorization: `Bearer ${memberToken}` },
      payload: { name: 'Salle Interdite', spaceType: 'MEETING_ROOM', capacity: 6 },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });

  it('SC-A06 / SC-A10 / SC-A11: admin can create, update and archive a space', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/spaces',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        name: 'Salle Turing',
        spaceType: 'MEETING_ROOM',
        capacity: 8,
        equipmentIds: [EQUIPMENT_ID],
      },
    });
    expect(create.statusCode).toBe(201);
    expect(create.json()).toEqual(
      expect.objectContaining({
        name: 'Salle Turing',
        capacity: 8,
        equipment: [expect.objectContaining({ id: EQUIPMENT_ID })],
      }),
    );
    const spaceId = create.json().id;

    const patch = await app.inject({
      method: 'PATCH',
      url: `/spaces/${spaceId}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { capacity: 10 },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().capacity).toBe(10);

    const archive = await app.inject({
      method: 'POST',
      url: `/spaces/${spaceId}/archive`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(archive.statusCode).toBe(200);
    expect(archive.json().isArchived).toBe(true);

    const list = await app.inject({
      method: 'GET',
      url: '/spaces',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().some((s) => s.id === spaceId)).toBe(false);
  });

  it('SC-A07: admin cannot create a desk with capacity ≠ 1', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/spaces',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { name: 'Poste X', spaceType: 'DESK', capacity: 2 },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INVALID_CAPACITY');
  });

  it('SC-A09: duplicate space name returns 409', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/spaces',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { name: 'Salle Ada', spaceType: 'MEETING_ROOM', capacity: 4 },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe('SPACE_NAME_TAKEN');
  });

  it('SC-A13 / SC-A14: admin equipment CRUD and attach/detach on a space', async () => {
    const createEquipment = await app.inject({
      method: 'POST',
      url: '/equipment',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { label: 'Tableau blanc' },
    });
    expect(createEquipment.statusCode).toBe(201);
    const newEquipmentId = createEquipment.json().id;

    const attach = await app.inject({
      method: 'POST',
      url: `/spaces/${ROOM_ID}/equipment`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { equipmentId: newEquipmentId },
    });
    expect(attach.statusCode).toBe(201);
    expect(attach.json().equipment).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: newEquipmentId })]),
    );

    const detach = await app.inject({
      method: 'DELETE',
      url: `/spaces/${ROOM_ID}/equipment/${newEquipmentId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(detach.statusCode).toBe(200);
    expect(detach.json().equipment.every((e) => e.id !== newEquipmentId)).toBe(true);

    const rename = await app.inject({
      method: 'PATCH',
      url: `/equipment/${newEquipmentId}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { label: 'Whiteboard' },
    });
    expect(rename.statusCode).toBe(200);
    expect(rename.json().label).toBe('Whiteboard');

    const delOk = await app.inject({
      method: 'DELETE',
      url: `/equipment/${newEquipmentId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(delOk.statusCode).toBe(204);

    const attachAgain = await app.inject({
      method: 'POST',
      url: `/spaces/${ROOM_ID}/equipment`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { equipmentId: EQUIPMENT_ID },
    });
    expect(attachAgain.statusCode).toBe(201);

    const delInUse = await app.inject({
      method: 'DELETE',
      url: `/equipment/${EQUIPMENT_ID}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(delInUse.statusCode).toBe(409);
    expect(delInUse.json().code).toBe('EQUIPMENT_IN_USE');
  });
});
