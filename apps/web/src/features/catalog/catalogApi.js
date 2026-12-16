import { apiGet } from '../../lib/apiClient.js';

/**
 * Catalog reads (apps/api/src/catalog/http/catalogRoutes.js).
 *
 *   GET /spaces            → active spaces
 *   GET /spaces?type=DESK|MEETING_ROOM
 */

export function listSpaces({ type } = {}) {
  const path = type ? `/spaces?type=${encodeURIComponent(type)}` : '/spaces';
  return apiGet(path);
}
