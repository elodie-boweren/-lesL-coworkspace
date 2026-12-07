const { buildApp } = require('../src/app');
const { Space } = require('../src/catalog/domain/space');
const {
  createInMemorySpaceRepository,
} = require('../src/catalog/infrastructure/inMemorySpaceRepository');

const ROOM_ID = '7b0c5d2e-1f4a-4c8e-9a1b-2c3d4e5f6a7b';

describe('catalog routes', () => {
  let app;
  let token;

  beforeAll(async () => {
    const room = Space.create({
      id: ROOM_ID,
      name: 'Salle Ada',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });
    app = buildApp({ catalog: { spaceRepository: createInMemorySpaceRepository([room]) } });
    await app.ready();
    token = app.jwt.sign({ sub: 'member-1', role: 'MEMBER' });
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
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([expect.objectContaining({ name: 'Salle Ada', capacity: 4 })]);
  });

  it('GET /spaces/:id returns 404 for an unknown space', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/spaces/00000000-0000-4000-8000-000000000000',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().code).toBe('SPACE_NOT_FOUND');
  });
});
