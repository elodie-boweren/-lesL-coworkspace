const { OccupancyStatus } = require('../domain/occupancyStatus');
const { BookingRules } = require('../domain/bookingRules');

const parisClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: BookingRules.TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Milliseconds until closing time (19:00) in Europe/Paris for the calendar day of `now`. */
function msUntilParisClosing(now) {
  const parts = Object.fromEntries(
    parisClock.formatToParts(now).map((part) => [part.type, part.value]),
  );
  const minutesNow = Number(parts.hour) * 60 + Number(parts.minute);
  const remaining = BookingRules.CLOSING_TIME_MINUTES - minutesNow;
  return Math.max(0, remaining) * 60_000;
}

/**
 * ListSpaceOccupancy — privacy-safe live status per space for the floor plan.
 * BUSY = a confirmed booking covers `now`.
 * SOON = free now, but a confirmed booking starts before closing today (Europe/Paris).
 */
function createListSpaceOccupancy({ bookingRepository, now = () => new Date() }) {
  return async function listSpaceOccupancy() {
    const at = now();
    const windowEnd = new Date(at.getTime() + msUntilParisClosing(at));
    // Still detect in-progress bookings even after closing.
    const rangeEnd = windowEnd > at ? windowEnd : new Date(at.getTime() + 1);
    const bookings = await bookingRepository.findConfirmedOverlappingRange({
      from: at,
      to: rangeEnd,
    });

    /** @type {Map<string, { status: string, startsAt: Date, endsAt: Date }>} */
    const bySpace = new Map();

    for (const booking of bookings) {
      const start = booking.timeSlot.start;
      const end = booking.timeSlot.end;
      const isBusy = start <= at && at < end;
      const isSoon = !isBusy && at < start && start < rangeEnd;
      if (!isBusy && !isSoon) continue;

      const nextStatus = isBusy ? OccupancyStatus.BUSY : OccupancyStatus.SOON;
      const current = bySpace.get(booking.spaceId);
      if (!current) {
        bySpace.set(booking.spaceId, { status: nextStatus, startsAt: start, endsAt: end });
        continue;
      }
      if (current.status === OccupancyStatus.SOON && nextStatus === OccupancyStatus.BUSY) {
        bySpace.set(booking.spaceId, { status: nextStatus, startsAt: start, endsAt: end });
      } else if (current.status === nextStatus && start < current.startsAt) {
        bySpace.set(booking.spaceId, { status: nextStatus, startsAt: start, endsAt: end });
      }
    }

    return [...bySpace.entries()].map(([spaceId, item]) => ({
      spaceId,
      status: item.status,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
    }));
  };
}

module.exports = { createListSpaceOccupancy, msUntilParisClosing };
