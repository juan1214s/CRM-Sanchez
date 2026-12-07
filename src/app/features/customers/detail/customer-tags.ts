import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CUSTOMER_LIMITS, CustomerDetail } from '../../../core/api/customer-types';
import { problemMessage } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';

/**
 * Etiquetas del cliente: quitar con la × y agregar con "+ Etiqueta".
 * La API guarda los nombres en minúsculas y no repite etiquetas; si ya la tenía, no pasa nada.
 */
@Component({
  selector: 'app-customer-tags',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './customer-tags.html',
})
export class CustomerTags {
  private readonly api = inject(CustomersApi);

  readonly customer = input.required<CustomerDetail>();
  readonly changed = output<CustomerDetail>();

  protected readonly maxLength = CUSTOMER_LIMITS.tagName;
  protected readonly adding = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async add(input: HTMLInputElement): Promise<void> {
    const name = input.value.trim();
    if (!name || this.busy()) return;
    await this.run(async () => {
      const tags = await firstValueFrom(this.api.addTag(this.customer().id, name));
      input.value = '';
      this.adding.set(false);
      this.emit(tags);
    }, 'No pudimos agregar la etiqueta.');
  }

  protected async remove(name: string): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.removeTag(this.customer().id, name));
      this.emit(this.customer().tags.filter((t) => t !== name));
    }, 'No pudimos quitar la etiqueta.');
  }

  private emit(tags: string[]): void {
    // updatedAt cambia para que la línea de tiempo se recargue y muestre el evento.
    this.changed.emit({ ...this.customer(), tags, updatedAt: new Date().toISOString() });
  }

  private async run(work: () => Promise<void>, fallback: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
    } catch (error) {
      this.error.set(problemMessage(error, fallback));
    } finally {
      this.busy.set(false);
    }
  }
}
