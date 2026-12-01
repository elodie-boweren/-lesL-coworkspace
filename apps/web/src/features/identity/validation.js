// Client-side checks only — the API stays the source of truth.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// French phone number: 06 12 34 56 78, 0612345678, +33 6 12 34 56 78…
const PHONE_PATTERN = /^(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/;
export const PASSWORD_MIN_LENGTH = 8;

export function validateLogIn({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = "L'email est obligatoire.";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Format d'email invalide.";
  if (!password) errors.password = 'Le mot de passe est obligatoire.';
  return errors;
}

export function validateRegistration({
  firstName,
  lastName,
  email,
  phone,
  password,
  passwordConfirmation,
}) {
  const errors = {};
  if (!firstName.trim()) errors.firstName = 'Le prénom est obligatoire.';
  if (!lastName.trim()) errors.lastName = 'Le nom est obligatoire.';
  if (!email.trim()) errors.email = "L'email est obligatoire.";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Format d'email invalide.";
  if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
    errors.phone = 'Numéro invalide (ex. 06 12 34 56 78).';
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (passwordConfirmation !== password) {
    errors.passwordConfirmation = 'Les mots de passe ne correspondent pas.';
  }
  return errors;
}
