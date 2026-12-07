const { buildApp } = require('../src/app');
const { Space } = require('../src/catalog/domain/space');
const { Equipment } = require('../src/catalog/domain/equipment');
const {
  createInMemorySpaceRepository,
} = require('../src/catalog/infrastructure/inMemorySpaceRepository');
const {
  createInMemoryEquipmentRepository,
} = require('../src/catalog/infrastructure/inMemoryEquipmentRepository');

const ROOM_ID = '7b0c5d2e-1f4a-4c8e-9a1b-2c3d4e5f6a7b';
const EQUIPMENT_ID = '11111111-1111-4111-8111-111111111111';

describe('catalog routes', () => {
  let app;
  let memberToken;
  let adminToken;
  let equipmentRepository;

  beforeAll(async () => {
    const projector = Equipment.create({ id: EQUIPMENT_ID, label: 'Vidéoprojecteur' });
    equipmentRepository = createInMemoryEquipmentRepository([projector]);

    const room = Space.create({
      id: ROOM_ID,
      name: 'Salle Ada',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });

    app = buildApp({
      catalog: {
        spaceRepository: createInMemorySpaceRepository([room], equipmentRepository),
        equipmentRepository,
      },
    });
    await app.ready();
    memberToken = app.jwt.sign({ sub: 'member-1', role: 'MEMBER' });
    adminToken = app.jwt.sign({ sub: 'admin-1', role: 'ADMIN' });
  });

  afterAll(() => app.close());

  it('GET /spaces returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/spaces' });
    expect(res.statusCode).toBe(401);
  });

  it('GET /spaces?type=MEETING_ROOM lists rooms', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/spaces?type=MEETING_ROOM',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([expect.objectContaining({ name: 'Salle Ada', capacity: 4 })]);
  });

  it('GET /spaces/:id returns 404 for an unknown space', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/spaces/00000000-0000-4000-8000-000000000000',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().code).toBe('SPACE_NOT_FOUND');
  });

  it('POST /spaces returns 403 for a member', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/spaces',
      headers: { authorization: `Bearer ${memberToken}` },
      payload: { name: 'Salle Interdite', spaceType: 'MEETING_ROOM', capacity: 6 },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });

  it('admin can create a space with equipment, archive it, and manage equipment CRUD', async () => {
    const createSpace = await app.inject({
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
    expect(createSpace.statusCode).toBe(201);
    expect(createSpace.json()).toEqual(
      expect.objectContaining({
        name: 'Salle Turing',
        capacity: 8,
        equipment: [expect.objectContaining({ label: 'Vidéoprojecteur' })],
      }),
    );
    const spaceId = createSpace.json().id;

    const patchSpace = await app.inject({
      method: 'PATCH',
      url: `/spaces/${spaceId}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { capacity: 10 },
    });
    expect(patchSpace.statusCode).toBe(200);
    expect(patchSpace.json().capacity).toBe(10);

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
      url: `/spaces/${spaceId}/equipment`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { equipmentId: newEquipmentId },
    });
    expect(attach.statusCode).toBe(201);
    expect(attach.json().equipment).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: EQUIPMENT_ID }),
        expect.objectContaining({ id: newEquipmentId }),
      ]),
    );

    const detach = await app.inject({
      method: 'DELETE',
      url: `/spaces/${spaceId}/equipment/${newEquipmentId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(detach.statusCode).toBe(200);
    expect(detach.json().equipment).toEqual([expect.objectContaining({ id: EQUIPMENT_ID })]);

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

    const delInUse = await app.inject({
      method: 'DELETE',
      url: `/equipment/${EQUIPMENT_ID}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(delInUse.statusCode).toBe(409);
    expect(delInUse.json().code).toBe('EQUIPMENT_IN_USE');

    const archive = await app.inject({
      method: 'POST',
      url: `/spaces/${spaceId}/archive`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(archive.statusCode).toBe(200);
    expect(archive.json().isArchived).toBe(true);
  });
});
