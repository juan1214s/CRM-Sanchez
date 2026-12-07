import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CUSTOMER_LIMITS } from '../../core/api/customer-types';
import { problemMessage } from '../../core/api/problem';
import { CustomersApi } from '../../core/data/customers-api';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { toTracking, trackingPair, trackingProblem } from './tracking-pairs';

/**
 * Alta de un cliente (POST /api/customers). Solo el email es obligatorio.
 *
 * El consentimiento de marketing no es parte del alta en la API: si se marca, después de crear
 * el cliente se envía PUT /api/customers/{id}/consent. Si ese segundo paso falla, el cliente ya
 * existe: se lleva a la ficha con un aviso para que lo marque ahí, en vez de dejar a la persona
 * en el formulario creyendo que nada se guardó (y que vuelva a crearlo, con un 409).
 */
@Component({
  selector: 'app-new-customer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AppAlert, AppButton, AppField, AppLabel],
  templateUrl: './new-customer-page.html',
})
export class NewCustomerPage {
  private readonly api = inject(CustomersApi);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly limits = CUSTOMER_LIMITS;
  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(CUSTOMER_LIMITS.email)]],
    firstName: ['', Validators.maxLength(CUSTOMER_LIMITS.name)],
    lastName: ['', Validators.maxLength(CUSTOMER_LIMITS.name)],
    phone: ['', Validators.maxLength(CUSTOMER_LIMITS.phone)],
    marketingConsent: [false],
    tracking: this.fb.array([trackingPair(this.fb)]),
  });
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly submitted = signal(false);

  protected get pairs() {
    return this.form.controls.tracking;
  }

  protected addPair(): void {
    if (this.pairs.length < CUSTOMER_LIMITS.trackingKeys) this.pairs.push(trackingPair(this.fb));
  }

  protected removePair(index: number): void {
    this.pairs.removeAt(index);
  }

  protected emailInvalid(): boolean {
    const email = this.form.controls.email;
    return email.invalid && (this.submitted() || email.touched);
  }

  protected async submit(): Promise<void> {
    if (this.saving()) return;
    this.submitted.set(true);
    const problem = this.validationProblem();
    if (problem) {
      this.error.set(problem);
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    try {
      const created = await firstValueFrom(
        this.api.create({
          email: v.email.trim(),
          firstName: v.firstName.trim() || null,
          lastName: v.lastName.trim() || null,
          phone: v.phone.trim() || null,
          tracking: toTracking(this.pairs),
        }),
      );
      let consentFailed = false;
      if (v.marketingConsent) {
        consentFailed = await firstValueFrom(this.api.setConsent(created.id, true)).then(
          () => false,
          () => true,
        );
      }
      await this.router.navigate(['/clientes', created.id], {
        queryParams: consentFailed ? { aviso: 'consentimiento' } : {},
      });
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos crear el cliente. Intenta de nuevo.'));
    } finally {
      this.saving.set(false);
    }
  }

  private validationProblem(): string | null {
    const c = this.form.controls;
    if (c.email.hasError('required')) return 'El email es obligatorio.';
    if (c.email.invalid) return 'El email no tiene un formato válido.';
    if (c.firstName.invalid || c.lastName.invalid) return `El nombre y el apellido admiten hasta ${CUSTOMER_LIMITS.name} caracteres.`;
    if (c.phone.invalid) return `El teléfono admite hasta ${CUSTOMER_LIMITS.phone} caracteres.`;
    return trackingProblem(this.pairs);
  }
}
