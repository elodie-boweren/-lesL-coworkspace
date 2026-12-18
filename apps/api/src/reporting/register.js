const { prisma } = require('../shared/prisma');
const { createGetDashboard } = require('./application/getDashboard');
const { createExportBookingsPdf } = require('./application/exportBookingsPdf');
const { createPrismaBookingStats } = require('./infrastructure/prismaBookingStats');
const { createPrismaCatalogStats } = require('./infrastructure/prismaCatalogStats');
const { createPrismaBookingExport } = require('./infrastructure/prismaBookingExport');
const { createPdfkitBookingExport } = require('./infrastructure/pdfkitBookingExport');

function registerReporting(app, overrides = {}) {
  const bookingStats = overrides.bookingStats ?? createPrismaBookingStats(prisma);
  const catalogStats = overrides.catalogStats ?? createPrismaCatalogStats(prisma);
  const bookingExport = overrides.bookingExport ?? createPrismaBookingExport(prisma);
  const pdfRenderer = overrides.pdfRenderer ?? createPdfkitBookingExport();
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
    exportBookingsPdf:
      overrides.exportBookingsPdf ??
      createExportBookingsPdf({
        bookingExport,
        pdfRenderer,
        now,
      }),
  });
}

module.exports = { registerReporting };
