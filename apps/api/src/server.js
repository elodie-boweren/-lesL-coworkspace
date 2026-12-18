const { buildApp } = require('./app');
const {
  scheduleBookingReminders,
} = require('./notification/jobs/scheduleBookingReminders');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const app = buildApp({ logger: true });

app
  .listen({ port: PORT, host: HOST })
  .then(() => {
    scheduleBookingReminders({
      sendBookingReminders: app.booking.sendBookingReminders,
      logger: app.log,
    });
  })
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
