import { apiDelete, apiGet, apiPatch, apiPost } from '../../lib/apiClient.js';

/**
 * Booking HTTP (apps/api/src/booking/http/bookingRoutes.js).
 *
 *   GET  /bookings                 → own bookings
 *   GET  /occupancy                → live FREE/SOON/BUSY per space (sparse)
 *   GET  /availability/week?spaceId=&weekStart=YYYY-MM-DD
 *   POST /bookings  { spaceId, startsAt, endsAt, visibility?, inviteeIds? }
 *     201 → confirmed booking
 *     409 → slot/member conflict
 *   POST /bookings/:id/invitations { inviteeIds }
 *   POST /bookings/recurring  { spaceId, frequency, weekday?, slotStart, slotEnd, startDate, endDate, visibility? }
 *     201 → { created, conflicts, recurringBookingId }
 *   PATCH /bookings/:id { startsAt, endsAt, spaceId? }
 *     200 → rescheduled booking
 *     409 → SLOT_ALREADY_BOOKED / MEMBER_ALREADY_BOOKED
 *     422 → MODIFICATION_DEADLINE_PASSED
 *   DELETE /bookings/:id           → cancel own booking
 */

export function listMyBookings() {
  return apiGet('/bookings');
}

export function listOccupancy() {
  return apiGet('/occupancy');
}

export function listWeeklyAvailability({ spaceId, weekStart }) {
  const params = new URLSearchParams({ spaceId, weekStart });
  return apiGet(`/availability/week?${params}`);
}

export function createBooking({ spaceId, startsAt, endsAt, visibility, inviteeIds }) {
  return apiPost('/bookings', {
    spaceId,
    startsAt,
    endsAt,
    ...(visibility ? { visibility } : {}),
    ...(inviteeIds?.length ? { inviteeIds } : {}),
  });
}

export function inviteToMeeting({ bookingId, inviteeIds }) {
  return apiPost(`/bookings/${bookingId}/invitations`, { inviteeIds });
}

export function createRecurringBooking({
  spaceId,
  frequency,
  weekday,
  slotStart,
  slotEnd,
  startDate,
  endDate,
  visibility,
}) {
  return apiPost('/bookings/recurring', {
    spaceId,
    frequency,
    ...(weekday != null ? { weekday } : {}),
    slotStart,
    slotEnd,
    startDate,
    endDate,
    ...(visibility ? { visibility } : {}),
  });
}

export function rescheduleBooking({ bookingId, startsAt, endsAt, spaceId }) {
  return apiPatch(`/bookings/${bookingId}`, {
    startsAt,
    endsAt,
    ...(spaceId ? { spaceId } : {}),
  });
}

export function cancelBooking(bookingId) {
  return apiDelete(`/bookings/${bookingId}`);
}
