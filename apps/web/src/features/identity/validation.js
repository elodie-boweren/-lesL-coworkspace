// Client-side checks only — the API stays the source of truth.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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
  password,
  passwordConfirmation,
}) {
  const errors = {};
  if (!firstName.trim()) errors.firstName = 'Le prénom est obligatoire.';
  if (!lastName.trim()) errors.lastName = 'Le nom est obligatoire.';
  if (!email.trim()) errors.email = "L'email est obligatoire.";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Format d'email invalide.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (passwordConfirmation !== password) {
    errors.passwordConfirmation = 'Les mots de passe ne correspondent pas.';
  }
  return errors;
}

export function validateForgotPassword({ email }) {
  const errors = {};
  if (!email.trim()) errors.email = "L'email est obligatoire.";
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Format d'email invalide.";
  return errors;
}

export function validateResetPassword({ password, passwordConfirmation }) {
  const errors = {};
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (passwordConfirmation !== password) {
    errors.passwordConfirmation = 'Les mots de passe ne correspondent pas.';
  }
  return errors;
}

export function validateProfile({ firstName, lastName, phone }) {
  const errors = {};
  if (!firstName.trim()) errors.firstName = 'Le prénom est obligatoire.';
  if (!lastName.trim()) errors.lastName = 'Le nom est obligatoire.';
  if (phone.trim().length > 30) errors.phone = 'Le numéro est trop long.';
  return errors;
}
