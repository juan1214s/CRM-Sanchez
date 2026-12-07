import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CUSTOMER_LIMITS, CustomerDetail } from '../../../core/api/customer-types';
import { problemMessage } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';
import { AppButton } from '../../../shared/ui/button';
import { AppField } from '../../../shared/ui/field';
import { toTracking, trackingPair, trackingProblem } from '../tracking-pairs';

/**
 * Origen del cliente (tracking). Al editar se reemplaza el conjunto completo
 * (PUT /api/customers/{id}/tracking): un par que se quita del formulario se borra.
 */
@Component({
  selector: 'app-customer-tracking',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppButton, AppField],
  templateUrl: './customer-tracking.html',
})
export class CustomerTracking {
  private readonly api = inject(CustomersApi);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly customer = input.required<CustomerDetail>();
  readonly changed = output<CustomerDetail>();

  protected readonly limits = CUSTOMER_LIMITS;
  protected readonly entries = computed(() => Object.entries(this.customer().tracking ?? {}));
  protected readonly pairs = this.fb.array([trackingPair(this.fb)]);
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Abre el editor con los pares actuales (o una fila vacía si no hay). */
  protected edit(): void {
    this.pairs.clear();
    for (const [key, value] of this.entries()) this.pairs.push(trackingPair(this.fb, key, value));
    if (this.pairs.length === 0) this.pairs.push(trackingPair(this.fb));
    this.error.set(null);
    this.editing.set(true);
  }

  protected addPair(): void {
    if (this.pairs.length < CUSTOMER_LIMITS.trackingKeys) this.pairs.push(trackingPair(this.fb));
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    const problem = trackingProblem(this.pairs);
    if (problem) return this.error.set(problem);
    this.saving.set(true);
    this.error.set(null);
    try {
      this.changed.emit(await firstValueFrom(this.api.replaceTracking(this.customer().id, toTracking(this.pairs))));
      this.editing.set(false);
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos guardar el origen.'));
    } finally {
      this.saving.set(false);
    }
  }
}
