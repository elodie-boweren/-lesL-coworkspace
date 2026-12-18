async function reportingRoutes(app) {
  app.get(
    '/admin/dashboard',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'Admin dashboard KPIs (today’s bookings + weekly occupancy)',
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            required: ['todayBookingsCount', 'weeklyOccupancyRate'],
            properties: {
              todayBookingsCount: { type: 'integer' },
              weeklyOccupancyRate: { type: 'number' },
              week: {
                type: 'object',
                properties: {
                  from: { type: 'string' },
                  to: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    async () => app.reporting.getDashboard(),
  );

  app.get(
    '/admin/bookings/export',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'Export all bookings as a PDF report',
        security: [{ bearerAuth: [] }],
        produces: ['application/pdf'],
      },
    },
    async (_request, reply) => {
      const file = await app.reporting.exportBookingsPdf();
      return reply
        .header('Content-Type', file.contentType)
        .header('Content-Disposition', `attachment; filename="${file.filename}"`)
        .send(file.buffer);
    },
  );
}

module.exports = reportingRoutes;
