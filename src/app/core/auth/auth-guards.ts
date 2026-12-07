import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CurrentAccount } from '../api/account-types';
import { AuthSession } from './auth-session';

/**
 * Guards de navegación. Solo deciden qué pantalla se muestra: la seguridad real está en la API,
 * que valida la cookie y el rol en cada petición. Un guard se puede saltar desde las
 * herramientas del navegador; la API no.
 */

/** Pantallas del CRM: sin sesión manda al login y recuerda a dónde se quería ir. */
export const requireSession: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const me = await currentOrNull(inject(AuthSession));
  return me?.user ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Pantallas de administración (equipo, API keys): un member vuelve a Clientes. */
export const requireAdmin: CanActivateFn = async () => {
  // Todo inject() va antes del primer await: después ya no hay contexto de inyección.
  const session = inject(AuthSession);
  const router = inject(Router);
  await currentOrNull(session);
  return session.isAdmin() ? true : router.createUrlTree(['/clientes']);
};

/** Login: con sesión abierta no tiene sentido mostrarlo. */
export const requireGuest: CanActivateFn = async () => {
  const router = inject(Router);
  const me = await currentOrNull(inject(AuthSession));
  return me?.user ? router.createUrlTree(['/clientes']) : true;
};

// Si la API no responde (red caída, 500) se trata como "sin sesión": se muestra el login, que
// avisará del problema al intentar entrar, en vez de dejar la navegación colgada en blanco.
async function currentOrNull(session: AuthSession): Promise<CurrentAccount | null> {
  try {
    return await session.ensureLoaded();
  } catch {
    return null;
  }
}
