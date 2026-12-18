import { apiGet, apiPatch, apiPost, apiUpload } from '../../lib/apiClient.js';

/*
 * Calls to the Identity & Access context of the API (apps/api/src/identity/http/authRoutes.js).
 *
 *   POST /auth/login         { email, password }
 *     200 → { accessToken, tokenType: 'Bearer' }
 *     401 → wrong credentials (INVALID_CREDENTIALS)
 *     403 → account not active yet (ACCOUNT_NOT_ACTIVE, message explains why)
 *   GET  /auth/me            (Bearer token)
 *     200 → { memberId, email, role, accountStatus, firstName?, lastName?, phone?, photoUrl? }
 *   PATCH /auth/me           { firstName?, lastName?, phone? }
 *     200 → updated profile (same shape as GET /auth/me)
 *   POST /auth/me/photo      multipart photo (JPEG, PNG, WebP)
 *   POST /auth/register      { firstName, lastName, email, password }
 *     201 → account created (status PENDING_EMAIL_VERIFICATION)
 *     409 → email already used (EMAIL_ALREADY_USED)
 *   POST /auth/verify-email  { token }
 *     200 → { message }
 *     400 → invalid or expired link (INVALID_TOKEN)
 *     409 → email already confirmed (EMAIL_ALREADY_VERIFIED)
 *   POST /auth/request-password-reset  { email }
 *     200 → { message } (always, anti-enumeration)
 *   POST /auth/reset-password  { token, password }
 *     200 → { message }
 *     400 → invalid or expired token (INVALID_TOKEN)
 */

function toSessionMember(profile) {
  const { memberId, ...rest } = profile;
  return { ...rest, id: memberId };
}

/**
 * Loads the authenticated member profile (name, email, role, status).
 * Pass `token` to override the global session token (e.g. right after login).
 * @returns {Promise<{ id: string, email: string, role: string, accountStatus?: string, firstName?: string|null, lastName?: string|null, phone?: string|null }>}
 */
export async function fetchCurrentMember(token) {
  const profile = await apiGet(
    '/auth/me',
    token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  );
  return toSessionMember(profile);
}

/**
 * Logs in, then asks the API who the member is (the token alone does not say).
 * @returns {Promise<{ token: string, member: { id: string, email: string, role: string, firstName?: string|null, lastName?: string|null } }>}
 */
export async function logIn({ email, password }) {
  const { accessToken } = await apiPost('/auth/login', { email, password });
  const member = await fetchCurrentMember(accessToken);
  return { token: accessToken, member: { email, ...member } };
}

export const registerMember = ({ firstName, lastName, email, password }) =>
  apiPost('/auth/register', { firstName, lastName, email, password });

export const verifyEmail = (token) => apiPost('/auth/verify-email', { token });

export const requestPasswordReset = ({ email }) =>
  apiPost('/auth/request-password-reset', { email });

export const resetPassword = ({ token, password }) =>
  apiPost('/auth/reset-password', { token, password });

/**
 * Updates the authenticated member profile (name, phone).
 * @returns {Promise<{ id: string, email: string, role: string, firstName?: string|null, lastName?: string|null, phone?: string|null }>}
 */
export async function updateProfile({ firstName, lastName, phone }) {
  const profile = await apiPatch('/auth/me', { firstName, lastName, phone });
  return toSessionMember(profile);
}

/** Uploads or replaces the authenticated member profile photo. */
export async function uploadProfilePhoto(file) {
  const body = new FormData();
  body.append('photo', file);
  const profile = await apiUpload('/auth/me/photo', body);
  return toSessionMember(profile);
}

/** Active colleagues (names only) for meeting invitations. */
export function listMemberDirectory() {
  return apiGet('/members/directory');
}
