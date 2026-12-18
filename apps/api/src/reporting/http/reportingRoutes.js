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
}

module.exports = reportingRoutes;
