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

const requestPasswordResetBody = z.object({
  email: z.string().min(1, { error: 'E-mail requis.' }),
});

const resetPasswordBody = z.object({
  token: z.string().min(1, { error: 'Jeton manquant.' }),
  password: z
    .string()
    .min(8, { error: 'Le mot de passe doit contenir au moins 8 caractères.' })
    .max(128, { error: 'Le mot de passe est trop long.' }),
});

const optionalName = z
  .string()
  .trim()
  .min(1, { error: 'Ce champ ne peut pas être vide.' })
  .max(100, { error: 'Ce champ est trop long.' })
  .nullable()
  .optional();

const updateProfileBody = z.object({
  firstName: optionalName,
  lastName: optionalName,
  phone: z
    .string()
    .trim()
    .max(30, { error: 'Le numéro de téléphone est trop long.' })
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value)),
});

module.exports = {
  registerBody,
  logInBody,
  verifyEmailBody,
  requestPasswordResetBody,
  resetPasswordBody,
  updateProfileBody,
};
