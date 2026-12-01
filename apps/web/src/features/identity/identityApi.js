import { apiPost } from '../../lib/apiClient.js';

/*
 * Calls to the Identity & Access context of the API (see docs/DOMAIN.md).
 *
 * Expected contract (to confirm with the back-end):
 *   POST /auth/login     { email, password }
 *     200 → { token, member: { id, email, firstName, lastName, role: 'MEMBER' | 'ADMIN' } }
 *     401 → wrong credentials
 *     403 → account not active yet (PENDING_EMAIL_VERIFICATION, PENDING_APPROVAL, INACTIVE)
 *   POST /auth/register  { firstName, lastName, email, phone, password }
 *     201 → account created (status PENDING_EMAIL_VERIFICATION)
 *     409 → email already used
 */

export const logIn = ({ email, password }) => apiPost('/auth/login', { email, password });

export const registerMember = ({ firstName, lastName, email, phone, password }) =>
  apiPost('/auth/register', { firstName, lastName, email, phone: phone || undefined, password });
