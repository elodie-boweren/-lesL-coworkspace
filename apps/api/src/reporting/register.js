const { prisma } = require('../shared/prisma');
const { createGetDashboard } = require('./application/getDashboard');
const { createPrismaBookingStats } = require('./infrastructure/prismaBookingStats');
const { createPrismaCatalogStats } = require('./infrastructure/prismaCatalogStats');

function registerReporting(app, overrides = {}) {
  const bookingStats = overrides.bookingStats ?? createPrismaBookingStats(prisma);
  const catalogStats = overrides.catalogStats ?? createPrismaCatalogStats(prisma);
  const now = overrides.now ?? (() => new Date());

  app.decorate('reporting', {
    getDashboard:
      overrides.getDashboard ??
      createGetDashboard({
        bookingStats,
        catalogStats,
        openingHoursPerDay: overrides.openingHoursPerDay,
        now,
      }),
  });
}

module.exports = { registerReporting };
