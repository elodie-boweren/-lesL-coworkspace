const { z } = require('zod');

const eventVisibility = z.enum(['PUBLIC', 'PRIVATE'], {
  error: 'Visibilité invalide.',
});

const createBookingBody = z.object({
  spaceId: z.uuid({ error: 'Identifiant d’espace invalide.' }),
  startsAt: z.string().min(1, { error: 'Date de début requise.' }),
  endsAt: z.string().min(1, { error: 'Date de fin requise.' }),
  visibility: eventVisibility.optional(),
  inviteeIds: z
    .array(z.uuid({ error: 'Identifiant de membre invalide.' }))
    .max(20, { error: 'Vous pouvez inviter au plus 20 collègues.' })
    .optional(),
});

const inviteMeetingBody = z.object({
  inviteeIds: z
    .array(z.uuid({ error: 'Identifiant de membre invalide.' }))
    .min(1, { error: 'Sélectionnez au moins un collègue à prévenir.' })
    .max(20, { error: 'Vous pouvez inviter au plus 20 collègues.' }),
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

const createRecurringBookingBody = z.object({
  spaceId: z.uuid({ error: 'Identifiant d’espace invalide.' }),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY'], {
    error: 'Fréquence de récurrence invalide.',
  }),
  weekday: z.number().int().min(1).max(7).optional(),
  slotStart: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, { error: 'Heure de début invalide (HH:MM).' }),
  slotEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, { error: 'Heure de fin invalide (HH:MM).' }),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'startDate doit être au format aaaa-mm-jj.' }),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'endDate doit être au format aaaa-mm-jj.' }),
  visibility: eventVisibility.optional(),
});

module.exports = {
  createBookingBody,
  inviteMeetingBody,
  bookingIdParams,
  rescheduleBookingBody,
  weeklyAvailabilityQuery,
  createRecurringBookingBody,
};
