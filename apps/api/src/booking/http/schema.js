const { z } = require('zod');

const createBookingBody = z.object({
  spaceId: z.uuid({ error: 'Identifiant d’espace invalide.' }),
  startsAt: z.string().min(1, { error: 'Date de début requise.' }),
  endsAt: z.string().min(1, { error: 'Date de fin requise.' }),
});

const bookingIdParams = z.object({
  id: z.uuid({ error: 'Identifiant de réservation invalide.' }),
});

const rescheduleBookingBody = z.object({
  startsAt: z.string().min(1, { error: 'Date de début requise.' }),
  endsAt: z.string().min(1, { error: 'Date de fin requise.' }),
  spaceId: z.uuid({ error: 'Identifiant d’espace invalide.' }).optional(),
});

const weeklyAvailabilityQuery = z.object({
  spaceId: z.uuid({ error: 'Identifiant d’espace invalide.' }),
  weekStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'weekStart doit être au format aaaa-mm-jj.' }),
});

module.exports = {
  createBookingBody,
  bookingIdParams,
  rescheduleBookingBody,
  weeklyAvailabilityQuery,
};
