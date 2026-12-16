import { apiGet, apiPost } from '../../lib/apiClient.js';

/**
 * Booking HTTP (apps/api/src/booking/http/bookingRoutes.js).
 *
 *   GET  /bookings                 → own bookings
 *   POST /bookings  { spaceId, startsAt, endsAt }
 *     201 → confirmed booking
 *     409 → slot/member conflict
 */

export function listMyBookings() {
  return apiGet('/bookings');
}

export function createBooking({ spaceId, startsAt, endsAt }) {
  return apiPost('/bookings', { spaceId, startsAt, endsAt });
}
