import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from '../../../core/auth/auth-session';
import { CUSTOMER_LIMITS, CustomerDetail, Note } from '../../../core/api/customer-types';
import { problemMessage } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';
import { AppButton } from '../../../shared/ui/button';
import { AppField } from '../../../shared/ui/field';

/**
 * Notas del cliente (POST /api/customers/{id}/notes). La API no liga la nota a un usuario: el
 * autor es texto libre. Se envía el email de quien tiene la sesión, para saber quién la escribió.
 */
@Component({
  selector: 'app-customer-notes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, AppButton, AppField],
  templateUrl: './customer-notes.html',
})
export class CustomerNotes {
  private readonly api = inject(CustomersApi);
  private readonly session = inject(AuthSession);

  readonly customer = input.required<CustomerDetail>();
  readonly added = output<Note>();

  protected readonly maxLength = CUSTOMER_LIMITS.noteBody;
  protected readonly body = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(CUSTOMER_LIMITS.noteBody)],
  });
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async save(): Promise<void> {
    const body = this.body.value.trim();
    if (!body || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const author = this.session.user()?.email.slice(0, CUSTOMER_LIMITS.noteAuthor) ?? null;
    try {
      this.added.emit(await firstValueFrom(this.api.addNote(this.customer().id, body, author)));
      this.body.reset();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos guardar la nota.'));
    } finally {
      this.saving.set(false);
    }
  }
}
