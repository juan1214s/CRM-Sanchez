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
      {
        path: 'clientes',
        title: 'Clientes · CRM Sánchez',
        loadComponent: () => import('./features/customers/customers-list-page').then((m) => m.CustomersListPage),
      },
      {
        path: 'clientes/nuevo',
        title: 'Nuevo cliente · CRM Sánchez',
        loadComponent: () => import('./features/customers/new-customer-page').then((m) => m.NewCustomerPage),
      },
      {
        // Va después de "clientes/nuevo" para que "nuevo" no se tome como un id.
        path: 'clientes/:id',
        title: 'Cliente · CRM Sánchez',
        loadComponent: () => import('./features/customers/detail/customer-detail-page').then((m) => m.CustomerDetailPage),
      },
      {
        path: 'tareas',
        title: 'Tareas · CRM Sánchez',
        loadComponent: () => import('./features/tasks/tasks-page').then((m) => m.TasksPage),
      },
      {
        path: 'ordenes',
        title: 'Órdenes · CRM Sánchez',
        loadComponent: () => import('./features/orders/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: 'ordenes/:id',
        title: 'Orden · CRM Sánchez',
        loadComponent: () => import('./features/orders/order-detail-page').then((m) => m.OrderDetailPage),
      },
      {
        path: 'webhooks',
        title: 'Webhooks · CRM Sánchez',
        canActivate: [requireAdmin],
        loadComponent: () => import('./features/webhooks/webhooks-page').then((m) => m.WebhooksPage),
      },
      {
        path: 'equipo',
        title: 'Equipo · CRM Sánchez',
        canActivate: [requireAdmin],
        loadComponent: () => import('./features/team/team-page').then((m) => m.TeamPage),
      },
      {
        path: 'claves-api',
        title: 'API keys · CRM Sánchez',
        canActivate: [requireAdmin],
        loadComponent: () => import('./features/api-keys/api-keys-page').then((m) => m.ApiKeysPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
