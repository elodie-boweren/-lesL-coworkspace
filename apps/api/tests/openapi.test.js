const { buildApp } = require('../src/app');

describe('OpenAPI / Swagger UI', () => {
  let app;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(() => app.close());

  it('exposes the OpenAPI document', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
    const spec = res.json();
    expect(spec.info.title).toMatch(/CoWork/i);
    expect(spec.paths['/health']).toBeTruthy();
    expect(spec.paths['/auth/login']).toBeTruthy();
    expect(spec.paths['/auth/request-password-reset']).toBeTruthy();
    expect(spec.paths['/auth/reset-password']).toBeTruthy();
    expect(spec.paths['/auth/me']?.get).toBeTruthy();
    expect(spec.paths['/auth/me']?.patch).toBeTruthy();
    expect(spec.paths['/auth/me/photo']?.post).toBeTruthy();
    expect(spec.paths['/admin/bookings/export']?.get).toBeTruthy();
    expect(spec.paths['/admin/members/{id}']?.get).toBeTruthy();
    expect(spec.paths['/admin/members/{id}']?.patch).toBeTruthy();
    expect(spec.paths['/admin/members/{id}/photo']?.delete).toBeTruthy();
    expect(spec.paths['/admin/members/{id}/bookings']?.get).toBeTruthy();
    expect(spec.paths['/members/directory']?.get).toBeTruthy();
    expect(spec.paths['/bookings/{id}/invitations']?.post).toBeTruthy();
    expect(spec.paths['/spaces']).toBeTruthy();
    expect(spec.components.securitySchemes.bearerAuth).toBeTruthy();
  });

  it('serves the Swagger UI', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatch(/swagger/i);
  });
});
