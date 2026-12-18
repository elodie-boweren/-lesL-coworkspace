import { apiDelete, apiGet, apiPost } from '../../lib/apiClient.js';

/**
 * Booking HTTP (apps/api/src/booking/http/bookingRoutes.js).
 *
 *   GET  /bookings                 → own bookings
 *   GET  /occupancy                → live FREE/SOON/BUSY per space (sparse)
 *   POST /bookings  { spaceId, startsAt, endsAt }
 *     201 → confirmed booking
 *     409 → slot/member conflict
 *   DELETE /bookings/:id           → cancel own booking
 */

export function listMyBookings() {
  return apiGet('/bookings');
}

export function listOccupancy() {
  return apiGet('/occupancy');
}

export function createBooking({ spaceId, startsAt, endsAt }) {
  return apiPost('/bookings', { spaceId, startsAt, endsAt });
}

export function cancelBooking(bookingId) {
  return apiDelete(`/bookings/${bookingId}`);
}
