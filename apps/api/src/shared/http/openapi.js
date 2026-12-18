const fp = require('fastify-plugin');
const swagger = require('@fastify/swagger');
const swaggerUi = require('@fastify/swagger-ui');

/**
 * OpenAPI document + Swagger UI at /docs.
 * Wrapped with fastify-plugin so route schemas from sibling plugins appear in the spec.
 * Zod remains the runtime validator in handlers.
 */
async function registerOpenApi(app) {
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: "CoWork'Space API",
        description:
          'HTTP API for identity, space catalog and bookings. ' +
          'Use **Authorize** with a JWT from `POST /auth/login`.',
        version: '0.1.0',
      },
      tags: [
        { name: 'Health', description: 'Liveness' },
        {
          name: 'Auth',
          description: 'Register, verify email, login, password reset',
        },
        { name: 'Catalog', description: 'Spaces and equipment (authenticated)' },
        { name: 'Booking', description: 'Book, cancel and reschedule spaces' },
        { name: 'Admin', description: 'Admin-only member and operations endpoints' },
        { name: 'Search', description: 'Global search across spaces and bookings' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
    },
  });
}

module.exports = { registerOpenApi: fp(registerOpenApi) };
