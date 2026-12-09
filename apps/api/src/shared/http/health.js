async function healthRoutes(app) {
  app.get(
    '/health',
    {
      schema: {
        tags: ['Health'],
        summary: 'Liveness probe',
        response: {
          200: {
            type: 'object',
            required: ['status', 'uptime'],
            properties: {
              status: { type: 'string', examples: ['ok'] },
              uptime: { type: 'number', description: 'Process uptime in seconds' },
            },
          },
        },
      },
    },
    async () => {
      return { status: 'ok', uptime: process.uptime() };
    },
  );
}

module.exports = healthRoutes;
