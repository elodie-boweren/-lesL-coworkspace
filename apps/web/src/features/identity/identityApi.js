import { apiGet, apiPost } from '../../lib/apiClient.js';

/*
 * Calls to the Identity & Access context of the API (apps/api/src/identity/http/authRoutes.js).
 *
 *   POST /auth/login         { email, password }
 *     200 → { accessToken, tokenType: 'Bearer' }
 *     401 → wrong credentials (INVALID_CREDENTIALS)
 *     403 → account not active yet (ACCOUNT_NOT_ACTIVE, message explains why)
 *   GET  /auth/me            (Bearer token)
 *     200 → { memberId, role: 'MEMBER' | 'ADMIN' }
 *   POST /auth/register      { firstName, lastName, email, password }
 *     201 → account created (status PENDING_EMAIL_VERIFICATION)
 *     409 → email already used (EMAIL_ALREADY_USED)
 *   POST /auth/verify-email  { token }
 *     200 → { message }
 *     400 → invalid or expired link (INVALID_TOKEN)
 *     409 → email already confirmed (EMAIL_ALREADY_VERIFIED)
 */

/**
 * Logs in, then asks the API who the member is (the token alone does not say).
 * @returns {Promise<{ token: string, member: { id: string, email: string, role: string } }>}
 */
export async function logIn({ email, password }) {
  const { accessToken } = await apiPost('/auth/login', { email, password });
  const { memberId, ...profile } = await apiGet('/auth/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  // /auth/me only returns { memberId, role } for now: keep the email typed at log-in
  // so the account menu has something to show. Any extra field (names…) is kept too.
  return { token: accessToken, member: { email, ...profile, id: memberId } };
}

export const registerMember = ({ firstName, lastName, email, password }) =>
  apiPost('/auth/register', { firstName, lastName, email, password });

export const verifyEmail = (token) => apiPost('/auth/verify-email', { token });
