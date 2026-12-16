import { apiPost } from '../../lib/apiClient.js';

/**
 * Booking writes (apps/api/src/booking/http/bookingRoutes.js).
 *
 *   POST /bookings  { spaceId, startsAt, endsAt }
 *     201 → confirmed booking
 *     409 → slot/member conflict
 */

export function createBooking({ spaceId, startsAt, endsAt }) {
  return apiPost('/bookings', { spaceId, startsAt, endsAt });
}
