const { OccupancyStatus } = require('../domain/occupancyStatus');

/** How far ahead a confirmed booking counts as « réservé bientôt ». */
const SOON_WINDOW_MS = 2 * 60 * 60 * 1000;

/**
 * ListSpaceOccupancy — privacy-safe live status per space for the floor plan.
 * BUSY = a confirmed booking covers `now`.
 * SOON = free now, but a confirmed booking starts within the next 2 hours.
 */
function createListSpaceOccupancy({
  bookingRepository,
  now = () => new Date(),
  soonWindowMs = SOON_WINDOW_MS,
}) {
  return async function listSpaceOccupancy() {
    const at = now();
    const rangeEnd = new Date(at.getTime() + soonWindowMs);
    // Overlap query is half-open on `to`; nudge past rangeEnd so a start exactly in 2h is included.
    const bookings = await bookingRepository.findConfirmedOverlappingRange({
      from: at,
      to: new Date(rangeEnd.getTime() + 1),
    });

    /** @type {Map<string, { status: string, startsAt: Date, endsAt: Date }>} */
    const bySpace = new Map();

    for (const booking of bookings) {
      const start = booking.timeSlot.start;
      const end = booking.timeSlot.end;
      const isBusy = start <= at && at < end;
      const isSoon = !isBusy && at < start && start <= rangeEnd;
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

module.exports = { createListSpaceOccupancy, SOON_WINDOW_MS };
