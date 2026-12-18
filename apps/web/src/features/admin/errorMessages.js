import { ApiError } from '../../lib/apiClient.js';

const NETWORK_ERROR = 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.';
const SERVER_ERROR = 'Le serveur ne répond pas pour le moment. Réessayez plus tard.';

function serverMessage(error) {
  return typeof error.body?.message === 'string' ? error.body.message : null;
}

export function adminErrorMessage(error) {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  if (error.status >= 500) return SERVER_ERROR;
  return serverMessage(error) ?? 'L’action a échoué. Réessayez.';
}
