import { CurrentAccount, UserRole } from '../core/api/account-types';

/** Respuesta de GET /api/me para las pruebas. */
export function fakeAccount(role: UserRole = 'admin', email = 'ana@tiendaaurora.com'): CurrentAccount {
  return { accountId: 1, name: 'Tienda Aurora', currency: 'COP', user: { id: 3, email, role } };
}

/** Cuerpo de error como lo manda la API (ProblemDetails). */
export function problem(status: number, title: string) {
  return { body: { title, status }, init: { status, statusText: 'Error' } };
}

/**
 * Espera a que terminen las promesas pendientes del componente (por ejemplo, un submit async
 * después de responder la petición falsa) y a que Angular vuelva a pintar.
 */
export async function settle(fixture: { whenStable(): Promise<unknown> }): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  await fixture.whenStable();
}
