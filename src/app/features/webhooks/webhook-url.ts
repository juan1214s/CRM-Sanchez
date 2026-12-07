import { WEBHOOK_LIMITS } from '../../core/api/webhook-types';

/**
 * Revisa la URL de un webhook antes de enviarla, con las mismas reglas que la API: absoluta,
 * `https` y de hasta 2000 caracteres. Devuelve un mensaje para mostrar o null.
 *
 * `https` es obligatorio porque cada entrega lleva datos de clientes; por `http` viajarían a la
 * vista de cualquiera en el camino. La firma HMAC prueba quién lo envía, pero no oculta nada.
 */
export function webhookUrlProblem(value: string): string | null {
  const text = value.trim();
  if (!text) return 'Escribe la URL que recibirá los avisos.';
  if (text.length > WEBHOOK_LIMITS.url) return `La URL admite hasta ${WEBHOOK_LIMITS.url} caracteres.`;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return 'La URL debe ser completa, por ejemplo https://tienda.com/webhooks/crm.';
  }
  if (url.protocol !== 'https:') return 'La URL debe empezar por https://.';
  if (url.username || url.password) return 'La URL no puede llevar usuario ni contraseña: usa el secreto de firma para autenticar.';
  return null;
}
