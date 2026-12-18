import {
  apiDelete,
  apiDownload,
  apiGet,
  apiPatch,
  apiPost,
  apiUpload,
} from '../../lib/apiClient.js';

/**
 * Admin HTTP helpers.
 *
 *   GET  /admin/dashboard          → { todayBookingsCount, weeklyOccupancyRate, week? }
 *   GET  /admin/bookings/export    → PDF attachment
 *   GET  /admin/members?status=PENDING_APPROVAL|ACTIVE|INACTIVE
 *   POST /admin/members/:id/approve
 *   POST /admin/members/:id/deactivate | /reactivate
 *   GET  /spaces?includeArchived=true
 *   POST /spaces
 *   PATCH /spaces/:id  { name?, capacity? }
 *   POST /spaces/:id/archive | /unarchive
 *   POST /spaces/:id/photo (multipart)
 *   DELETE /spaces/:id/photo
 *   POST /spaces/:id/equipment
 *   DELETE /spaces/:id/equipment/:equipmentId
 *   GET|POST /equipment
 *   PATCH|DELETE /equipment/:id
 */

export function fetchDashboard() {
  return apiGet('/admin/dashboard');
}

export function exportBookingsPdf() {
  return apiDownload('/admin/bookings/export', { fallbackFilename: 'reservations.pdf' });
}

export function listPendingMembers() {
  return apiGet('/admin/members?status=PENDING_APPROVAL');
}

export function listMembers() {
  return apiGet('/admin/members');
}

export function approveMember(memberId) {
  return apiPost(`/admin/members/${memberId}/approve`);
}

export function deactivateMember(memberId) {
  return apiPost(`/admin/members/${memberId}/deactivate`);
}

export function reactivateMember(memberId) {
  return apiPost(`/admin/members/${memberId}/reactivate`);
}

export function listSpaces({ includeArchived = false } = {}) {
  const path = includeArchived ? '/spaces?includeArchived=true' : '/spaces';
  return apiGet(path);
}

export function createSpace({ name, spaceType, capacity }) {
  return apiPost('/spaces', {
    name,
    spaceType,
    ...(capacity !== undefined && capacity !== '' ? { capacity: Number(capacity) } : {}),
  });
}

export function updateSpace(spaceId, { name, capacity }) {
  const body = {};
  if (name !== undefined) body.name = name;
  if (capacity !== undefined && capacity !== '') body.capacity = Number(capacity);
  return apiPatch(`/spaces/${spaceId}`, body);
}

export function archiveSpace(spaceId) {
  return apiPost(`/spaces/${spaceId}/archive`);
}

export function unarchiveSpace(spaceId) {
  return apiPost(`/spaces/${spaceId}/unarchive`);
}

export function uploadSpacePhoto(spaceId, file) {
  const body = new FormData();
  body.append('photo', file);
  return apiUpload(`/spaces/${spaceId}/photo`, body);
}

export function clearSpacePhoto(spaceId) {
  return apiDelete(`/spaces/${spaceId}/photo`);
}

export function listEquipment() {
  return apiGet('/equipment');
}

export function createEquipment({ label }) {
  return apiPost('/equipment', { label });
}

export function updateEquipment(equipmentId, { label }) {
  return apiPatch(`/equipment/${equipmentId}`, { label });
}

export function deleteEquipment(equipmentId) {
  return apiDelete(`/equipment/${equipmentId}`);
}

export function attachEquipmentToSpace(spaceId, equipmentId) {
  return apiPost(`/spaces/${spaceId}/equipment`, { equipmentId });
}

export function detachEquipmentFromSpace(spaceId, equipmentId) {
  return apiDelete(`/spaces/${spaceId}/equipment/${equipmentId}`);
}
