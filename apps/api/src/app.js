const Fastify = require('fastify');
const healthRoutes = require('./shared/http/health');
const devEmailRoutes = require('./notification/http/devEmails');
const { registerNotification } = require('./notification/register');

function buildApp(options = {}) {
  const { emailSender, eventBus, getAdminEmails, ...fastifyOpts } = options;
  const app = Fastify(fastifyOpts);

  registerNotification(app, { emailSender, eventBus, getAdminEmails });
  app.register(healthRoutes);
  app.register(devEmailRoutes);

  return app;
}

module.exports = { buildApp };
