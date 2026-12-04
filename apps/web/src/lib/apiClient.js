// Thin wrapper around fetch for calling the CoWork'Space API.
// In dev, `/api` is proxied to the Fastify server (see vite.config.js).
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

// JWT of the logged-in member, sent as a Bearer token on every request.
// Set by the AuthProvider on log in / log out.
let authToken = null;

export function setAuthToken(token) {
  authToken = token ?? null;
}

export class ApiError extends Error {
  constructor(status, body) {
    super(`API error ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export async function apiRequest(path, { method = 'GET', body, headers, ...options } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(authToken && { Authorization: `Bearer ${authToken}` }),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }
  return data;
}

export const apiGet = (path, options) => apiRequest(path, { ...options, method: 'GET' });

export const apiPost = (path, body, options) =>
  apiRequest(path, { ...options, method: 'POST', body });
