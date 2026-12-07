import { Routes } from '@angular/router';
import { requireAdmin, requireGuest, requireSession } from './core/auth/auth-guards';

/**
 * Rutas del dashboard. Cada pantalla se carga solo cuando se abre (loadComponent).
 *
 * Las URL están en español y ninguna empieza por /api ni /auth: esos prefijos los atiende la
 * API (el proxy en desarrollo, CloudFront en producción). Por eso la pantalla de API keys vive
 * en /claves-api y no en /api-keys, que el proxy mandaría a la API.
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión · CRM Sánchez',
    canActivate: [requireGuest],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'invitacion',
    title: 'Aceptar invitación · CRM Sánchez',
    loadComponent: () => import('./features/auth/accept-invitation-page').then((m) => m.AcceptInvitationPage),
  },
  {
    path: '',
    canActivate: [requireSession],
    loadComponent: () => import('./layout/app-shell').then((m) => m.AppShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'clientes' },
      {
        path: 'mi-cuenta',
        title: 'Mi cuenta · CRM Sánchez',
        loadComponent: () => import('./features/account/my-account-page').then((m) => m.MyAccountPage),
      },
      comingSoon('clientes', 'Clientes'),
      comingSoon('tareas', 'Tareas'),
      comingSoon('ordenes', 'Órdenes'),
      comingSoon('webhooks', 'Webhooks'),
      { ...comingSoon('equipo', 'Equipo'), canActivate: [requireAdmin] },
      { ...comingSoon('claves-api', 'API keys'), canActivate: [requireAdmin] },
    ],
  },
  { path: '**', redirectTo: '' },
];

// Provisional hasta que llegue cada sección (docs/roadmap.md).
function comingSoon(path: string, title: string) {
  return {
    path,
    title: `${title} · CRM Sánchez`,
    data: { title },
    loadComponent: () => import('./features/pending/coming-soon-page').then((m) => m.ComingSoonPage),
  };
}
