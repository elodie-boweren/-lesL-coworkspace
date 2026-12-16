const { z } = require('zod');

const createBookingBody = z.object({
  spaceId: z.uuid({ error: 'Identifiant d’espace invalide.' }),
  startsAt: z.string().min(1, { error: 'Date de début requise.' }),
  endsAt: z.string().min(1, { error: 'Date de fin requise.' }),
});

module.exports = { createBookingBody };
