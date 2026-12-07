import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Address, AddressType, CUSTOMER_LIMITS, CustomerDetail } from '../../../core/api/customer-types';
import { problemMessage } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';
import { ADDRESS_TYPE_LABEL } from '../../../shared/format/labels';
import { AppButton } from '../../../shared/ui/button';
import { AppField, AppLabel } from '../../../shared/ui/field';

/**
 * Direcciones del cliente y alta de una nueva (POST /api/customers/{id}/addresses).
 * Si la nueva es predeterminada, la API quita esa marca a las demás del mismo tipo; por eso,
 * después de agregarla, se toma la ficha completa de nuevo en vez de sumarla a la lista local.
 */
@Component({
  selector: 'app-customer-addresses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppButton, AppField, AppLabel],
  templateUrl: './customer-addresses.html',
})
export class CustomerAddresses {
  private readonly api = inject(CustomersApi);

  readonly customer = input.required<CustomerDetail>();
  readonly changed = output<CustomerDetail>();

  protected readonly limits = CUSTOMER_LIMITS;
  protected readonly typeLabel = ADDRESS_TYPE_LABEL;
  protected readonly form = inject(NonNullableFormBuilder).group({
    type: ['shipping' as AddressType],
    line1: ['', [Validators.required, Validators.maxLength(CUSTOMER_LIMITS.addressLine)]],
    line2: ['', Validators.maxLength(CUSTOMER_LIMITS.addressLine)],
    city: ['', [Validators.required, Validators.maxLength(CUSTOMER_LIMITS.city)]],
    state: ['', Validators.maxLength(CUSTOMER_LIMITS.state)],
    postalCode: ['', Validators.maxLength(CUSTOMER_LIMITS.postalCode)],
    country: ['CO', [Validators.required, Validators.pattern(/^[A-Za-z]{2}$/)]],
    isDefault: [false],
  });
  protected readonly adding = signal(false);
  protected street = (a: Address) => [a.line1, a.line2].filter(Boolean).join(', ');
  protected place = (a: Address) =>
    [[a.city, a.state].filter(Boolean).join(', '), a.postalCode, a.country].filter(Boolean).join(' · ');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async save(): Promise<void> {
    if (this.saving()) return;
    const c = this.form.controls;
    if (c.line1.invalid || c.city.invalid) return this.error.set('La dirección y la ciudad son obligatorias.');
    if (c.country.invalid) return this.error.set('El país es un código de 2 letras, por ejemplo CO.');
    if (this.form.invalid) return this.error.set('Algún campo es demasiado largo.');

    this.saving.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    try {
      const id = this.customer().id;
      await firstValueFrom(
        this.api.addAddress(id, {
          type: v.type,
          line1: v.line1.trim(),
          line2: v.line2.trim() || null,
          city: v.city.trim(),
          state: v.state.trim() || null,
          postalCode: v.postalCode.trim() || null,
          country: v.country.trim().toUpperCase(),
          isDefault: v.isDefault,
        }),
      );
      this.changed.emit(await firstValueFrom(this.api.get(id)));
      this.form.reset();
      this.adding.set(false);
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos guardar la dirección.'));
    } finally {
      this.saving.set(false);
    }
  }
}
