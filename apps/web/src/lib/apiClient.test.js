import {
  ApiError,
  apiDownload,
  apiGet,
  apiPost,
  setAuthToken,
  setUnauthorizedHandler,
} from './apiClient.js';

const jsonResponse = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('apiClient', () => {
  it('prefixes the path with /api and parses JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/health')).resolves.toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('uses VITE_API_URL as base URL when it is set', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test');
    vi.resetModules();
    const { apiGet: apiGetWithEnv } = await import('./apiClient.js');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await apiGetWithEnv('/health');

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/health');
    vi.unstubAllEnvs();
  });

  it('sends the JWT as a Bearer token once logged in', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);

    await apiGet('/bookings');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();

    setAuthToken('jwt-123');
    await apiGet('/bookings');
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer jwt-123');
  });

  it('sends a JSON body on POST', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 1 }, 201));
    vi.stubGlobal('fetch', fetchMock);

    await apiPost('/bookings', { spaceId: 'A1' });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.method).toBe('POST');
    expect(options.body).toBe('{"spaceId":"A1"}');
    expect(options.headers['Content-Type']).toBe('application/json');
  });

  it('throws an ApiError with status and body on a non-2xx response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ message: 'conflict' }, 409)));

    const error = await apiGet('/bookings').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.body).toEqual({ message: 'conflict' });
  });

  it('notifies the unauthorized handler on 401 when a JWT was sent', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    setAuthToken('expired-jwt');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ code: 'UNAUTHORIZED', message: 'Authentification requise.' }, 401),
        ),
    );

    await expect(apiGet('/spaces')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    setUnauthorizedHandler(null);
    setAuthToken(null);
  });

  it('does not notify unauthorized when no JWT was sent', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    setAuthToken(null);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ code: 'INVALID_CREDENTIALS' }, 401)),
    );

    await expect(apiPost('/auth/login', { email: 'a@b.c', password: 'x' })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(onUnauthorized).not.toHaveBeenCalled();

    setUnauthorizedHandler(null);
  });

  it('downloads a binary file and reads the attachment filename', async () => {
    setAuthToken('jwt-123');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('%PDF-1.4', {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="reservations-2026-12-18.pdf"',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const file = await apiDownload('/admin/bookings/export', {
      fallbackFilename: 'reservations.pdf',
    });

    expect(file.filename).toBe('reservations-2026-12-18.pdf');
    expect(await file.blob.text()).toBe('%PDF-1.4');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt-123');
  });
});
