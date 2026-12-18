const cron = require('node-cron');

/** Hourly, 5 minutes past the hour — matches the [now+24h, now+25h) reminder window. */
const DEFAULT_SCHEDULE = '5 * * * *';

/**
 * Schedules SendBookingReminders with node-cron.
 * Disable with BOOKING_REMINDER_CRON=off (useful locally / in some deploys).
 *
 * @returns {{ stop: () => void } | null}
 */
function scheduleBookingReminders({
  sendBookingReminders,
  logger,
  schedule = process.env.BOOKING_REMINDER_CRON_SCHEDULE || DEFAULT_SCHEDULE,
}) {
  if (process.env.BOOKING_REMINDER_CRON === 'off') {
    logger?.info?.('Booking reminder cron disabled (BOOKING_REMINDER_CRON=off)');
    return null;
  }

  if (!cron.validate(schedule)) {
    logger?.error?.({ schedule }, 'Invalid BOOKING_REMINDER_CRON_SCHEDULE — cron not started');
    return null;
  }

  const task = cron.schedule(schedule, async () => {
    try {
      const result = await sendBookingReminders();
      logger?.info?.({ sentCount: result.sentCount }, 'Booking reminder job finished');
    } catch (error) {
      logger?.error?.({ err: error }, 'Booking reminder job failed');
    }
  });

  logger?.info?.({ schedule }, 'Booking reminder cron scheduled');
  return task;
}

module.exports = { scheduleBookingReminders, DEFAULT_SCHEDULE };
