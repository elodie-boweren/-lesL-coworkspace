import { apiGet } from '../../lib/apiClient.js';

/**
 * Global search (apps/api/src/search/http/searchRoutes.js).
 *
 *   GET /search?q=  → { query, spaces, bookings }
 */

export function globalSearch(q) {
  const params = new URLSearchParams({ q });
  return apiGet(`/search?${params}`);
}
