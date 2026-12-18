const { z } = require('zod');

const searchQuery = z.object({
  q: z
    .string({ error: 'Le terme de recherche est obligatoire.' })
    .trim()
    .min(1, { error: 'Le terme de recherche est obligatoire.' })
    .max(80, { error: 'Le terme de recherche est trop long.' }),
});

module.exports = { searchQuery };
