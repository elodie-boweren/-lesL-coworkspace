/** Live floor-plan status for a space (privacy-safe: no member identity). */
const OccupancyStatus = Object.freeze({
  FREE: 'FREE',
  SOON: 'SOON',
  BUSY: 'BUSY',
});

module.exports = { OccupancyStatus };
