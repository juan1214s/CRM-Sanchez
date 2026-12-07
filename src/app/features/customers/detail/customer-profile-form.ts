import { ChangeDetectionStrategy, Component, inject, input, OnInit, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CUSTOMER_LIMITS, CustomerDetail } from '../../../core/api/customer-types';
import { problemMessage } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';
import { AppAlert } from '../../../shared/ui/alert';
import { AppButton } from '../../../shared/ui/button';
import { AppField, AppLabel } from '../../../shared/ui/field';

/**
 * Edición de nombre, apellido y teléfono (PUT /api/customers/{id}). El email no se edita: es la
 * identidad del cliente en la empresa y lo usa la tienda para encontrarlo.
 */
@Component({
  selector: 'app-customer-profile-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel],
  templateUrl: './customer-profile-form.html',
})
export class CustomerProfileForm implements OnInit {
  private readonly api = inject(CustomersApi);

  readonly customer = input.required<CustomerDetail>();
  readonly saved = output<CustomerDetail>();
  readonly cancelled = output<void>();

  protected readonly limits = CUSTOMER_LIMITS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', Validators.maxLength(CUSTOMER_LIMITS.name)],
    lastName: ['', Validators.maxLength(CUSTOMER_LIMITS.name)],
    phone: ['', Validators.maxLength(CUSTOMER_LIMITS.phone)],
  });
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const c = this.customer();
    this.form.setValue({ firstName: c.firstName ?? '', lastName: c.lastName ?? '', phone: c.phone ?? '' });
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.error.set(`Nombre y apellido admiten hasta ${this.limits.name} caracteres; el teléfono, hasta ${this.limits.phone}.`);
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    try {
      const updated = await firstValueFrom(
        this.api.update(this.customer().id, {
          firstName: v.firstName.trim() || null,
          lastName: v.lastName.trim() || null,
          phone: v.phone.trim() || null,
        }),
      );
      this.saved.emit(updated);
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos guardar los cambios.'));
    } finally {
      this.saving.set(false);
    }
  }
}
