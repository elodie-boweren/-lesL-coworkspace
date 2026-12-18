import { ApiError } from '../../lib/apiClient.js';

const NETWORK_ERROR = 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.';
const SERVER_ERROR = 'Le serveur ne répond pas pour le moment. Réessayez plus tard.';

function serverMessage(error) {
  return typeof error.body?.message === 'string' ? error.body.message : null;
}

/** Turns a failed log-in request into a message for the member. */
export function logInErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status === 401) return 'Email ou mot de passe incorrect.';
  if (error.status === 403) {
    return (
      serverMessage(error) ??
      "Votre compte n'est pas encore actif : validez votre email ou attendez la validation d'un administrateur."
    );
  }
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'La connexion a échoué. Réessayez.';
}

/** Turns a failed registration request into a message for the visitor. */
export function registerErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status === 409) return 'Un compte existe déjà avec cet email.';
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'Vérifiez les informations saisies.';
}

/** Turns a failed email confirmation into a message for the visitor. */
export function verifyEmailErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status === 409) return 'Cette adresse email est déjà confirmée.';
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'Ce lien est invalide ou a expiré.';
}

/** Turns a failed password-reset request into a message for the visitor. */
export function requestPasswordResetErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'Impossible d’envoyer le lien. Réessayez.';
}

/** Turns a failed password reset into a message for the visitor. */
export function resetPasswordErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'Ce lien est invalide ou a expiré.';
}

/** Turns a failed profile update into a message for the member. */
export function updateProfileErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'Impossible d’enregistrer le profil. Réessayez.';
}

/** Turns a failed profile photo upload into a message for the member. */
export function updateProfilePhotoErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'Impossible d’enregistrer la photo. Réessayez.';
}
