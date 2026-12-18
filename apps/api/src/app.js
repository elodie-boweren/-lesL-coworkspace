const path = require('node:path');
const Fastify = require('fastify');
const multipart = require('@fastify/multipart');
const fastifyStatic = require('@fastify/static');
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
const { registerReporting } = require('./reporting/register');
const reportingRoutes = require('./reporting/http/reportingRoutes');
const { registerSearch } = require('./search/register');
const searchRoutes = require('./search/http/searchRoutes');

function buildApp(options = {}) {
  const {
    emailSender,
    eventBus: injectedBus,
    getAdminEmails,
    identity,
    catalog,
    booking,
    reporting,
    ...fastifyOpts
  } = options;
  const app = Fastify(fastifyOpts);
  const eventBus = injectedBus ?? createEventBus();

  app.setErrorHandler(errorHandler);
  registerNotification(app, { emailSender, eventBus, getAdminEmails });
  registerIdentity(app, { eventBus, ...identity });
  registerCatalog(app, catalog);
  registerBooking(app, { eventBus, ...booking });
  registerReporting(app, reporting);
  registerSearch(app);

  const uploadRoot = app.catalog.spacePhotoStorage?.rootDir ?? path.join(process.cwd(), 'uploads');

  app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  });
  app.register(fastifyStatic, {
    root: uploadRoot,
    prefix: '/uploads/',
    decorateReply: false,
  });

  app.register(registerOpenApi);
  app.register(healthRoutes);
  app.register(devEmailRoutes);
  app.register(authRoutes);
  app.register(adminMemberRoutes);
  app.register(catalogRoutes);
  app.register(bookingRoutes);
  app.register(reportingRoutes);
  app.register(searchRoutes);

  return app;
}

module.exports = { buildApp };
