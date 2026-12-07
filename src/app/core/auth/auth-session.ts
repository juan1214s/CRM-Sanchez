import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AcceptInvitationRequest,
  ChangePasswordRequest,
  CurrentAccount,
  LoginRequest,
} from '../api/account-types';
import { problemStatus } from '../api/problem';

/**
 * Estado de la sesión de quien usa el dashboard.
 *
 * La sesión en sí es la cookie `crm_session` que deja la API: es HttpOnly, así que este código
 * no puede leerla ni guardarla, y un script inyectado tampoco. Lo único que se guarda aquí, en
 * memoria, es la respuesta de GET /api/me para pintar la interfaz. Al recargar la página se
 * vuelve a preguntar a la API.
 *
 * Patrón: fachada sobre las rutas /auth y /api/me, con el estado expuesto como signals de solo
 * lectura. Los componentes y guards nunca llaman a esas rutas directamente.
 */
@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly http = inject(HttpClient);

  private readonly current = signal<CurrentAccount | null>(null);
  private loading: Promise<CurrentAccount | null> | null = null;

  /** Empresa y usuario de la sesión, o null si no hay sesión (o aún no se sabe). */
  readonly account = this.current.asReadonly();
  readonly user = computed(() => this.current()?.user ?? null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');

  /**
   * Pregunta a la API si hay sesión. Se llama una vez por carga de la página: llamadas
   * simultáneas (varios guards a la vez) comparten la misma petición.
   * Un 401 no es un error: significa que no hay sesión.
   */
  ensureLoaded(): Promise<CurrentAccount | null> {
    this.loading ??= firstValueFrom(this.http.get<CurrentAccount>('/api/me')).then(
      (me) => this.set(me),
      (error: unknown) => {
        if (problemStatus(error) === 401) return this.set(null);
        // Un fallo de red o un 500 no prueba que no haya sesión: se permite reintentar.
        this.loading = null;
        throw error;
      },
    );
    return this.loading;
  }

  /** Inicia sesión. Si las credenciales no sirven, la promesa falla con el 401 de la API. */
  async login(request: LoginRequest): Promise<CurrentAccount> {
    const me = await firstValueFrom(this.http.post<CurrentAccount>('/auth/login', request));
    return this.set(me) as CurrentAccount;
  }

  /** Fija la contraseña de una invitación. La API deja la sesión iniciada. */
  async acceptInvitation(request: AcceptInvitationRequest): Promise<CurrentAccount> {
    const me = await firstValueFrom(this.http.post<CurrentAccount>('/auth/accept-invitation', request));
    return this.set(me) as CurrentAccount;
  }

  /** Cambia la contraseña. La API cierra las otras sesiones del usuario y renueva esta. */
  async changePassword(request: ChangePasswordRequest): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/me/password', request));
  }

  /** Cierra la sesión en la API y olvida los datos en memoria, aunque la API no responda. */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post<void>('/auth/logout', null));
    } finally {
      this.forget();
    }
  }

  /**
   * Olvida la sesión sin llamar a la API. Lo usa el interceptor cuando la API responde 401:
   * la cookie ya no sirve (venció, cambió la contraseña o un admin quitó el acceso).
   */
  forget(): void {
    this.set(null);
  }

  private set(me: CurrentAccount | null): CurrentAccount | null {
    this.current.set(me);
    this.loading = Promise.resolve(me);
    return me;
  }
}
