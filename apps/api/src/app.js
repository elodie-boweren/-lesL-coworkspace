const Fastify = require('fastify');
const healthRoutes = require('./shared/http/health');
const { registerOpenApi } = require('./shared/http/openapi');
const devEmailRoutes = require('./notification/http/devEmails');
const authRoutes = require('./identity/http/authRoutes');
const catalogRoutes = require('./catalog/http/catalogRoutes');
const { registerCatalog } = require('./catalog/register');
const { errorHandler } = require('./shared/http/errorHandler');
const { createEventBus } = require('./shared/eventBus');
const { registerNotification } = require('./notification/register');
const { registerIdentity } = require('./identity/register');

function buildApp(options = {}) {
  const {
    emailSender,
    eventBus: injectedBus,
    getAdminEmails,
    identity,
    catalog,
    ...fastifyOpts
  } = options;
  const app = Fastify(fastifyOpts);
  const eventBus = injectedBus ?? createEventBus();

  app.setErrorHandler(errorHandler);
  registerNotification(app, { emailSender, eventBus, getAdminEmails });
  registerIdentity(app, { eventBus, ...identity });
  registerCatalog(app, catalog);

  app.register(registerOpenApi);
  app.register(healthRoutes);
  app.register(devEmailRoutes);
  app.register(authRoutes);
  app.register(catalogRoutes);

  return app;
}

module.exports = { buildApp };
