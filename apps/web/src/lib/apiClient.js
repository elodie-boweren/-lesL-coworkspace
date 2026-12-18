// Thin wrapper around fetch for calling the CoWork'Space API.
// In dev, `/api` is proxied to the Fastify server (see vite.config.js).
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

// JWT of the logged-in member, sent as a Bearer token on every request.
// Set by the AuthProvider on log in / log out.
let authToken = null;

/** Called when a request that carried a JWT receives 401 (expired / invalid session). */
let onUnauthorized = null;

export function setAuthToken(token) {
  authToken = token ?? null;
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = typeof handler === 'function' ? handler : null;
}

export class ApiError extends Error {
  constructor(status, body) {
    super(`API error ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function parseResponse(response) {
  const isJson = response.headers.get('content-type')?.includes('application/json');
  return isJson ? response.json() : response.text();
}

function rejectIfNotOk(response, data) {
  if (response.ok) return data;
  // Stale UI session: JWT expired/invalid while localStorage still thinks we're logged in.
  if (response.status === 401 && authToken) {
    onUnauthorized?.();
  }
  throw new ApiError(response.status, data);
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

  const data = await parseResponse(response);
  return rejectIfNotOk(response, data);
}

export const apiGet = (path, options) => apiRequest(path, { ...options, method: 'GET' });

export const apiPost = (path, body, options) =>
  apiRequest(path, { ...options, method: 'POST', body });

export const apiPatch = (path, body, options) =>
  apiRequest(path, { ...options, method: 'PATCH', body });

export const apiDelete = (path, options) => apiRequest(path, { ...options, method: 'DELETE' });

function filenameFromDisposition(header, fallback) {
  const match = /filename="([^"]+)"/i.exec(header ?? '');
  return match?.[1] ?? fallback;
}

/** Downloads a binary file (PDF, etc.) with the session Bearer token. */
export async function apiDownload(path, { fallbackFilename = 'export.bin' } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      ...(authToken && { Authorization: `Bearer ${authToken}` }),
    },
  });

  if (!response.ok) {
    const data = await parseResponse(response);
    return rejectIfNotOk(response, data);
  }

  return {
    blob: await response.blob(),
    filename: filenameFromDisposition(
      response.headers.get('content-disposition'),
      fallbackFilename,
    ),
  };
}

/** Multipart upload (do not set Content-Type — the browser sets the boundary). */
export async function apiUpload(path, formData, { method = 'POST', ...options } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    method,
    headers: {
      ...(authToken && { Authorization: `Bearer ${authToken}` }),
    },
    body: formData,
  });

  const data = await parseResponse(response);
  return rejectIfNotOk(response, data);
}
