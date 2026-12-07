import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiKey, CreatedApiKey, TEAM_LIMITS } from '../../core/api/admin-types';
import { problemMessage } from '../../core/api/problem';
import { AdminApi } from '../../core/data/admin-api';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { OneTimeSecret } from '../../shared/ui/one-time-secret';

/**
 * API keys de la empresa (solo admin): crear, ver cuáles se usan y revocar.
 *
 * Una key por integración (la tienda, un reporte…): así se revoca solo la que se filtra o deja
 * de usarse, y se puede rotar sin cortar el servicio (crear la nueva, configurarla, revocar la
 * vieja). La key en claro se muestra una sola vez; la lista solo conoce su prefijo.
 */
@Component({
  selector: 'app-api-keys-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel, OneTimeSecret],
  templateUrl: './api-keys-page.html',
})
export class ApiKeysPage {
  private readonly api = inject(AdminApi);

  protected readonly keys = rxResource({ stream: () => this.api.apiKeys() });
  protected readonly list = computed(() => (this.keys.hasValue() ? this.keys.value() : []));

  protected readonly limits = TEAM_LIMITS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(TEAM_LIMITS.apiKeyName)]],
    readOnly: [false],
  });
  protected readonly creating = signal(false);
  protected readonly created = signal<CreatedApiKey | null>(null);
  protected readonly confirming = signal<ApiKey | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async create(): Promise<void> {
    if (this.creating()) return;
    const v = this.form.getRawValue();
    if (!v.name.trim()) return this.error.set('Ponle un nombre que diga para qué se usa, por ejemplo "Tienda en línea".');
    this.creating.set(true);
    this.error.set(null);
    try {
      this.created.set(await firstValueFrom(this.api.createApiKey(v.name.trim(), v.readOnly)));
      this.form.reset();
      this.keys.reload();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos crear la key.'));
    } finally {
      this.creating.set(false);
    }
  }

  /** Revocar no tiene vuelta atrás: la integración que la usa deja de funcionar al instante. */
  protected async revoke(key: ApiKey): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.revokeApiKey(key.id));
      this.keys.reload();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos revocar la key.'));
    } finally {
      this.busy.set(false);
      this.confirming.set(null);
    }
  }
}
