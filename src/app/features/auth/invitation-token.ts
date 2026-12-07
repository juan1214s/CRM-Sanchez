/** Prefijo que la API pone a los tokens de invitación (Invitations.TokenPrefix). */
export const INVITATION_TOKEN_PREFIX = 'inv_';

/**
 * Lee el token de invitación del fragmento de la URL (`#inv_…`) y lo borra de la barra de
 * direcciones con `history.replaceState`, para que no quede en el historial, en una captura de
 * pantalla ni en un enlace copiado después. Devuelve null si el fragmento no parece un token.
 *
 * Recibe `location` y `history` como parámetros para poder probarla sin un navegador.
 */
export function readInvitationToken(
  location: Pick<Location, 'hash' | 'pathname' | 'search'>,
  history: Pick<History, 'replaceState' | 'state'>,
): string | null {
  const raw = location.hash.replace(/^#/, '').trim();
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  // Solo caracteres de base64url: lo demás no puede ser un token que haya emitido la API.
  return raw.startsWith(INVITATION_TOKEN_PREFIX) && /^[A-Za-z0-9_-]{8,200}$/.test(raw) ? raw : null;
}
