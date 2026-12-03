const Fastify = require('fastify');
const healthRoutes = require('./shared/http/health');
const devEmailRoutes = require('./notification/http/devEmails');
const authRoutes = require('./identity/http/authRoutes');
const { errorHandler } = require('./shared/http/errorHandler');
const { createEventBus } = require('./shared/eventBus');
const { registerNotification } = require('./notification/register');
const { registerIdentity } = require('./identity/register');

function buildApp(options = {}) {
  const { emailSender, eventBus: injectedBus, getAdminEmails, identity, ...fastifyOpts } = options;
  const app = Fastify(fastifyOpts);
  const eventBus = injectedBus ?? createEventBus();

  app.setErrorHandler(errorHandler);
  registerNotification(app, { emailSender, eventBus, getAdminEmails });
  registerIdentity(app, { eventBus, ...identity });

  app.register(healthRoutes);
  app.register(devEmailRoutes);
  app.register(authRoutes);

  return app;
}

module.exports = { buildApp };
