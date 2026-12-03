const { z } = require('zod');

const registerBody = z.object({
  email: z.email({ error: 'Adresse e-mail invalide.' }),
  password: z
    .string()
    .min(8, { error: 'Le mot de passe doit contenir au moins 8 caractères.' })
    .max(128, { error: 'Le mot de passe est trop long.' }),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
});

const logInBody = z.object({
  email: z.string().min(1, { error: 'E-mail requis.' }),
  password: z.string().min(1, { error: 'Mot de passe requis.' }),
});

const verifyEmailBody = z.object({
  token: z.string().min(1, { error: 'Jeton manquant.' }),
});

module.exports = { registerBody, logInBody, verifyEmailBody };
