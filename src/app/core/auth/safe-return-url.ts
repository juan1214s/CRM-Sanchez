/**
 * Devuelve `candidate` solo si es una ruta interna del dashboard; si no, `fallback`.
 *
 * El login recibe a dónde volver en `?returnUrl=`. Sin esta comprobación, un enlace como
 * `/login?returnUrl=https://sitio-falso.com` o `//sitio-falso.com` mandaría a la persona,
 * recién autenticada y confiada, a otro sitio (redirección abierta, útil para phishing).
 */
export function safeReturnUrl(candidate: string | null | undefined, fallback = '/clientes'): string {
  if (!candidate) return fallback;
  // Debe empezar por una sola barra. "//x" y "/\x" los navegadores los leen como otro dominio.
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.startsWith('/\\')) return fallback;
  // Caracteres de control o espacios pueden esconder un esquema ("/\tjavascript:").
  // eslint-disable-next-line no-control-regex -- buscar caracteres de control es justo el objetivo.
  if (/[\u0000-\u001f\u007f\s]/.test(candidate)) return fallback;
  // No volver a pantallas de acceso: sería un bucle.
  if (candidate.startsWith('/login') || candidate.startsWith('/invitacion')) return fallback;
  return candidate;
}
