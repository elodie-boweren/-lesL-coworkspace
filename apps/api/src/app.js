const Fastify = require('fastify');
const healthRoutes = require('./shared/http/health');
const { registerOpenApi } = require('./shared/http/openapi');
const devEmailRoutes = require('./notification/http/devEmails');
const authRoutes = require('./identity/http/authRoutes');
const adminMemberRoutes = require('./identity/http/adminMemberRoutes');
const catalogRoutes = require('./catalog/http/catalogRoutes');
const { registerCatalog } = require('./catalog/register');
const { registerBooking } = require('./booking/register');
const bookingRoutes = require('./booking/http/bookingRoutes');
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
    booking,
    ...fastifyOpts
  } = options;
  const app = Fastify(fastifyOpts);
  const eventBus = injectedBus ?? createEventBus();

  app.setErrorHandler(errorHandler);
  registerNotification(app, { emailSender, eventBus, getAdminEmails });
  registerIdentity(app, { eventBus, ...identity });
  registerCatalog(app, catalog);
  registerBooking(app, { eventBus, ...booking });

  app.register(registerOpenApi);
  app.register(healthRoutes);
  app.register(devEmailRoutes);
  app.register(authRoutes);
  app.register(adminMemberRoutes);
  app.register(catalogRoutes);
  app.register(bookingRoutes);

  return app;
}

module.exports = { buildApp };
