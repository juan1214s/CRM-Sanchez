import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { problemMessage } from '../../core/api/problem';
import { AuthSession } from '../../core/auth/auth-session';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, passwordValidators } from '../../shared/password-rules';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { readInvitationToken } from './invitation-token';

/**
 * Aceptar una invitación: la persona llega con el enlace que le pasó un admin
 * (`/invitacion#inv_…`), fija su contraseña y queda con la sesión iniciada
 * (POST /auth/accept-invitation).
 *
 * El token viaja en el fragmento (#) y no en la ruta ni en la query: el navegador nunca envía
 * el fragmento al servidor, así que no queda en logs de CloudFront, del proxy ni de la API.
 * Al leerlo se borra de la barra de direcciones y del historial.
 */
@Component({
  selector: 'app-accept-invitation-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel],
  host: { class: 'flex min-h-dvh items-center justify-center bg-ground px-6 py-12' },
  templateUrl: './accept-invitation-page.html',
})
export class AcceptInvitationPage implements OnInit {
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  protected readonly min = PASSWORD_MIN_LENGTH;
  protected readonly max = PASSWORD_MAX_LENGTH;
  protected token: string | null = null;

  protected readonly form = inject(NonNullableFormBuilder).group({ password: ['', passwordValidators] });
  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected readonly length = computed(() => Array.from(this.password()).length);
  protected readonly ready = computed(() => this.length() >= this.min && this.length() <= this.max);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.token = readInvitationToken(window.location, window.history);
  }

  protected async submit(): Promise<void> {
    if (!this.token || !this.ready() || this.submitting()) return;
    this.submitting.set(true);
    this.error.set(null);
    try {
      await this.session.acceptInvitation({ token: this.token, password: this.form.getRawValue().password });
      await this.router.navigateByUrl('/clientes');
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos aceptar la invitación. Intenta de nuevo.'));
    } finally {
      this.submitting.set(false);
    }
  }
}
