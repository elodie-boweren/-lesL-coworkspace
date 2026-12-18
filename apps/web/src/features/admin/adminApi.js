import { apiGet, apiPost } from '../../lib/apiClient.js';

/**
 * Admin HTTP helpers.
 *
 *   GET  /admin/members?status=PENDING_APPROVAL
 *   POST /admin/members/:id/approve
 *   GET  /spaces
 *   POST /spaces
 *   POST /spaces/:id/archive
 */

export function listPendingMembers() {
  return apiGet('/admin/members?status=PENDING_APPROVAL');
}

export function approveMember(memberId) {
  return apiPost(`/admin/members/${memberId}/approve`);
}

export function listSpaces() {
  return apiGet('/spaces');
}

export function createSpace({ name, spaceType, capacity }) {
  return apiPost('/spaces', {
    name,
    spaceType,
    ...(capacity !== undefined && capacity !== '' ? { capacity: Number(capacity) } : {}),
  });
}

export function archiveSpace(spaceId) {
  return apiPost(`/spaces/${spaceId}/archive`);
}
