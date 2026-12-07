/**
 * Arma el enlace que el admin le pasa a la persona invitada: `https://crm…/invitacion#inv_…`.
 *
 * El token va en el fragmento (`#`), que el navegador nunca envía al servidor: no queda en logs
 * de CloudFront ni en el encabezado Referer. La pantalla de invitación lo lee y lo borra de la
 * barra de direcciones (features/auth/invitation-token.ts).
 *
 * Se codifica por si la API cambiara el alfabeto del token: un `#` o un espacio no deben romper
 * el enlace.
 */
export function invitationLink(origin: string, token: string): string {
  return `${origin}/invitacion#${encodeURIComponent(token)}`;
}
