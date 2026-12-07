import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthSession } from '../core/auth/auth-session';
import { initialsOf } from '../shared/initials';

interface NavItem {
  label: string;
  path: string;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { label: 'Clientes', path: '/clientes' },
  { label: 'Tareas', path: '/tareas' },
  { label: 'Órdenes', path: '/ordenes' },
  { label: 'Webhooks', path: '/webhooks', adminOnly: true },
  { label: 'Equipo', path: '/equipo', adminOnly: true },
  { label: 'API keys', path: '/claves-api', adminOnly: true },
];

/**
 * Marco de las pantallas con sesión: barra superior con el nombre de la empresa, la navegación
 * en pastillas y el acceso a "Mi cuenta". Un member no ve Equipo ni API keys (la API tampoco
 * se lo permitiría, y los guards lo devuelven a Clientes si entra por URL).
 */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  host: { class: 'flex min-h-dvh flex-col bg-ground' },
  templateUrl: './app-shell.html',
})
export class AppShell {
  private readonly session = inject(AuthSession);

  protected readonly accountName = computed(() => this.session.account()?.name ?? '');
  protected readonly email = computed(() => this.session.user()?.email ?? '');
  protected readonly initials = computed(() => initialsOf(this.email()));
  protected readonly nav = computed(() => NAV.filter((item) => !item.adminOnly || this.session.isAdmin()));
}
