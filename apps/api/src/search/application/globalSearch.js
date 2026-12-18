const MAX_RESULTS = 20;

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
}

function matches(haystack, needle) {
  return normalizeText(haystack).includes(needle);
}

function spaceMatches(space, needle) {
  if (matches(space.name, needle)) return true;
  return (space.equipment ?? []).some((item) => matches(item.label, needle));
}

function bookingMatches(booking, needle) {
  return matches(booking.spaceName, needle) || matches(booking.title, needle);
}

/**
 * Global search — presentation query over catalog spaces + the member's bookings.
 */
function createGlobalSearch({ listSpaces, listMyBookings }) {
  return async function globalSearch({ q, memberId, includeArchived = false } = {}) {
    const query = String(q ?? '').trim();
    const needle = normalizeText(query);

    const [spaces, bookings] = await Promise.all([
      listSpaces({ includeArchived }),
      listMyBookings({ memberId }),
    ]);

    return {
      query,
      spaces: spaces.filter((space) => spaceMatches(space, needle)).slice(0, MAX_RESULTS),
      bookings: bookings.filter((booking) => bookingMatches(booking, needle)).slice(0, MAX_RESULTS),
    };
  };
}

module.exports = { createGlobalSearch };
