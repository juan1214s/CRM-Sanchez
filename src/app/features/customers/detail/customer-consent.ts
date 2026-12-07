import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CustomerDetail } from '../../../core/api/customer-types';
import { problemMessage } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';

/**
 * Consentimiento de marketing (PUT /api/customers/{id}/consent). La API guarda cuándo cambió,
 * porque es la prueba de que la persona aceptó recibir publicidad.
 */
@Component({
  selector: 'app-customer-consent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <section class="flex items-center justify-between gap-3 rounded-[20px] border border-line bg-surface p-[18px] text-sm">
      <label for="consentimiento" class="flex flex-col gap-0.5">
        <span class="font-semibold">Acepta marketing</span>
        <span class="text-xs text-muted">
          {{ customer().marketingConsentAt ? 'Cambió el ' + (customer().marketingConsentAt | date: 'd MMM y') : 'Nunca se ha registrado' }}
        </span>
        @if (error()) {
          <span role="alert" class="text-xs text-danger">{{ error() }}</span>
        }
      </label>
      <input id="consentimiento" type="checkbox" class="size-[22px] accent-ok" [checked]="customer().marketingConsent" [disabled]="busy()" (change)="toggle($event)" />
    </section>
  `,
})
export class CustomerConsent {
  private readonly api = inject(CustomersApi);

  readonly customer = input.required<CustomerDetail>();
  readonly changed = output<CustomerDetail>();

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async toggle(event: Event): Promise<void> {
    const box = event.target as HTMLInputElement;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.changed.emit(await firstValueFrom(this.api.setConsent(this.customer().id, box.checked)));
    } catch (error) {
      box.checked = this.customer().marketingConsent;
      this.error.set(problemMessage(error, 'No pudimos guardar el consentimiento.'));
    } finally {
      this.busy.set(false);
    }
  }
}
