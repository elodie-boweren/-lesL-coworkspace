const { buildApp } = require('../src/app');

describe('GET /admin/dashboard (acceptance AD-A03)', () => {
  let app;
  let adminToken;
  let memberToken;

  beforeAll(async () => {
    app = buildApp({
      reporting: {
        getDashboard: async () => ({
          todayBookingsCount: 2,
          weeklyOccupancyRate: 0.25,
          week: {
            from: '2027-03-15T00:00:00.000+01:00',
            to: '2027-03-22T00:00:00.000+01:00',
          },
        }),
      },
    });
    await app.ready();
    adminToken = app.jwt.sign({ sub: 'admin-1', role: 'ADMIN' });
    memberToken = app.jwt.sign({ sub: 'member-1', role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('returns dashboard figures for an admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/dashboard',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(
      expect.objectContaining({
        todayBookingsCount: 2,
        weeklyOccupancyRate: 0.25,
      }),
    );
  });

  it('forbids a non-admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/dashboard',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/admin/dashboard' });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /admin/bookings/export (acceptance AD-A04)', () => {
  let app;
  let adminToken;
  let memberToken;

  beforeAll(async () => {
    app = buildApp({
      reporting: {
        exportBookingsPdf: async () => ({
          buffer: Buffer.from('%PDF-1.4 test'),
          filename: 'reservations-2026-12-18.pdf',
          contentType: 'application/pdf',
        }),
      },
    });
    await app.ready();
    adminToken = app.jwt.sign({ sub: 'admin-1', role: 'ADMIN' });
    memberToken = app.jwt.sign({ sub: 'member-1', role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('returns a PDF attachment for an admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/bookings/export',
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toMatch(/reservations-2026-12-18\.pdf/);
    expect(res.body.startsWith('%PDF')).toBe(true);
  });

  it('forbids a non-admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/bookings/export',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/admin/bookings/export' });
    expect(res.statusCode).toBe(401);
  });
});
