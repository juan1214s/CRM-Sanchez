import { HttpErrorResponse } from '@angular/common/http';

/**
 * Convierte un error de la API en un mensaje para la persona.
 *
 * La API responde los errores como ProblemDetails (`application/problem+json`) con un `title`
 * escrito en español para mostrarse tal cual (por ejemplo "Ya existe un cliente con el email…").
 * Si el error no trae título, o es de red, se usa `fallback`: nunca se muestra el texto técnico
 * de una excepción, que podría filtrar detalles internos.
 */
export function problemMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.';
    const title = readTitle(error.error);
    if (title) return title;
  }
  return fallback;
}

/** Código HTTP del error, o null si no vino de una respuesta HTTP. */
export function problemStatus(error: unknown): number | null {
  return error instanceof HttpErrorResponse ? error.status : null;
}

function readTitle(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('title' in body)) return null;
  const title = (body as { title: unknown }).title;
  return typeof title === 'string' && title.trim().length > 0 ? title : null;
}
