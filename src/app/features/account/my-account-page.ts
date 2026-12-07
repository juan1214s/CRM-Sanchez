import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { problemMessage } from '../../core/api/problem';
import { AuthSession } from '../../core/auth/auth-session';
import { initialsOf } from '../../shared/initials';
import {
  matchingPasswords,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  passwordValidators,
} from '../../shared/password-rules';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';

/**
 * Mi cuenta: datos de la sesión, cambio de contraseña (POST /api/me/password) y cierre de
 * sesión. Al cambiar la contraseña la API cierra las otras sesiones del usuario y renueva esta.
 */
@Component({
  selector: 'app-my-account-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel],
  templateUrl: './my-account-page.html',
})
export class MyAccountPage {
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);

  protected readonly min = PASSWORD_MIN_LENGTH;
  protected readonly max = PASSWORD_MAX_LENGTH;
  protected readonly account = this.session.account;
  protected readonly user = this.session.user;
  protected readonly initials = computed(() => initialsOf(this.user()?.email ?? ''));
  protected readonly roleLabel = computed(() => (this.user()?.role === 'admin' ? 'Administrador' : 'Miembro'));

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', passwordValidators],
      confirmation: ['', Validators.required],
    },
    { validators: matchingPasswords('newPassword', 'confirmation') },
  );
  protected readonly saving = signal(false);
  protected readonly leaving = signal(false);
  protected readonly result = signal<{ kind: 'error' | 'success'; text: string } | null>(null);
  private readonly submitted = signal(false);

  protected newInvalid = () => this.submitted() && this.form.controls.newPassword.invalid;
  protected mismatch = () =>
    (this.submitted() || this.form.controls.confirmation.dirty) && this.form.hasError('passwordMismatch');

  protected async changePassword(): Promise<void> {
    if (this.saving()) return;
    this.submitted.set(true);
    if (this.form.invalid) {
      this.result.set({ kind: 'error', text: this.validationMessage() });
      return;
    }
    this.saving.set(true);
    this.result.set(null);
    const { currentPassword, newPassword } = this.form.getRawValue();
    try {
      await this.session.changePassword({ currentPassword, newPassword });
      this.form.reset();
      this.submitted.set(false);
      this.result.set({ kind: 'success', text: 'Listo. Cerramos tus otras sesiones.' });
    } catch (error) {
      this.form.controls.currentPassword.reset();
      this.result.set({ kind: 'error', text: problemMessage(error, 'No pudimos cambiar la contraseña. Intenta de nuevo.') });
    } finally {
      this.saving.set(false);
    }
  }

  protected async logout(): Promise<void> {
    this.leaving.set(true);
    try {
      await this.session.logout();
    } finally {
      await this.router.navigateByUrl('/login');
    }
  }

  private validationMessage(): string {
    const c = this.form.controls;
    if (c.currentPassword.invalid) return 'Escribe tu contraseña actual.';
    if (c.newPassword.invalid) return `La contraseña nueva debe tener entre ${this.min} y ${this.max} caracteres.`;
    return 'Las dos contraseñas no coinciden.';
  }
}
