const { z } = require('zod');

const listSpacesQuery = z.object({
  type: z.enum(['DESK', 'MEETING_ROOM'], { error: 'Type d’espace invalide.' }).optional(),
});
const spaceIdParams = z.object({
  id: z.uuid({ error: 'Identifiant d’espace invalide.' }),
});

module.exports = { listSpacesQuery, spaceIdParams };
