import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { problemStatus } from '../../core/api/problem';
import { AuthSession } from '../../core/auth/auth-session';
import { safeReturnUrl } from '../../core/auth/safe-return-url';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';

/**
 * Inicio de sesión con email y contraseña (POST /auth/login).
 *
 * Ante cualquier fallo de credenciales muestra el mismo mensaje, igual que la API: no se dice
 * si el email existe ni si la cuenta quedó bloqueada por intentos fallidos, para no ayudar a
 * quien prueba emails ajenos.
 */
@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel],
  host: { class: 'flex min-h-dvh flex-wrap bg-ground' },
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  /** Query params de la URL (withComponentInputBinding). */
  readonly returnUrl = input<string>();
  readonly expirada = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly expired = computed(() => this.expirada() === '1' && !this.error());

  protected async submit(): Promise<void> {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.error.set('Escribe tu email y tu contraseña.');
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      await this.session.login(this.form.getRawValue());
      await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
    } catch (error) {
      // La contraseña nunca se queda escrita después de un intento fallido.
      this.form.controls.password.reset();
      this.error.set(
        problemStatus(error) === 401
          ? 'Email o contraseña incorrectos.'
          : 'No pudimos iniciar sesión. Intenta de nuevo en un momento.',
      );
    } finally {
      this.submitting.set(false);
    }
  }
}
