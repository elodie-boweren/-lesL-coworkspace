const { z } = require('zod');

const listSpacesQuery = z.object({
  type: z.enum(['DESK', 'MEETING_ROOM'], { error: 'Type d’espace invalide.' }).optional(),
  includeArchived: z
    .enum(['true', 'false'], { error: 'includeArchived doit être true ou false.' })
    .optional()
    .transform((v) => v === 'true'),
});

const spaceIdParams = z.object({
  id: z.uuid({ error: 'Identifiant d’espace invalide.' }),
});

const equipmentIdParams = z.object({
  id: z.uuid({ error: 'Identifiant d’équipement invalide.' }),
});

const spaceEquipmentParams = z.object({
  id: z.uuid({ error: 'Identifiant d’espace invalide.' }),
  equipmentId: z.uuid({ error: 'Identifiant d’équipement invalide.' }),
});

const createSpaceBody = z.object({
  name: z.string().trim().min(1, { error: 'Le nom de l’espace est obligatoire.' }).max(120),
  spaceType: z.enum(['DESK', 'MEETING_ROOM'], { error: 'Type d’espace invalide.' }),
  capacity: z.number().int().positive().optional(),
  equipmentIds: z.array(z.uuid()).optional().default([]),
});

const updateSpaceBody = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: 'Le nom de l’espace est obligatoire.' })
      .max(120)
      .optional(),
    capacity: z.number().int().positive().optional(),
  })
  .refine((body) => body.name !== undefined || body.capacity !== undefined, {
    message: 'Aucun champ à mettre à jour.',
  });

const createEquipmentBody = z.object({
  label: z
    .string()
    .trim()
    .min(1, { error: 'Le libellé de l’équipement est obligatoire.' })
    .max(120),
});

const updateEquipmentBody = z.object({
  label: z
    .string()
    .trim()
    .min(1, { error: 'Le libellé de l’équipement est obligatoire.' })
    .max(120),
});

const attachEquipmentBody = z.object({
  equipmentId: z.uuid({ error: 'Identifiant d’équipement invalide.' }),
});

module.exports = {
  listSpacesQuery,
  spaceIdParams,
  equipmentIdParams,
  spaceEquipmentParams,
  createSpaceBody,
  updateSpaceBody,
  createEquipmentBody,
  updateEquipmentBody,
  attachEquipmentBody,
};
