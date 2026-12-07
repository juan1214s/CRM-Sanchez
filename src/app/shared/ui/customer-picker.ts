import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, model, OnDestroy, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CustomerSummary } from '../../core/api/customer-types';
import { CustomersApi } from '../../core/data/customers-api';
import { customerName } from '../format/labels';
import { AppField } from './field';

/**
 * Buscador para elegir un cliente (GET /api/customers?text=). Muestra hasta 6 coincidencias
 * 300 ms después de la última tecla; elegir una fija `selected`.
 *
 * Sigue el patrón combobox de ARIA: el campo controla la lista, flechas para moverse, Enter
 * para elegir y Escape para cerrar.
 */
@Component({
  selector: 'app-customer-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppField],
  templateUrl: './customer-picker.html',
})
export class CustomerPicker implements OnDestroy {
  private readonly api = inject(CustomersApi);

  /** Cliente elegido, o null. Enlazable con `[(selected)]`. */
  readonly selected = model<CustomerSummary | null>(null);
  /** Id del texto que nombra el campo (el campo está dentro del componente, no en la página). */
  readonly labelledBy = input<string>();

  /**
   * Texto del campo. Sigue al cliente elegido (y se vacía si el formulario lo pone en null),
   * pero mientras se escribe manda lo escrito.
   */
  protected readonly text = linkedSignal(() => {
    const chosen = this.selected();
    return chosen ? customerName(chosen) : '';
  });
  protected readonly options = signal<CustomerSummary[]>([]);
  protected readonly active = signal(-1);
  protected readonly open = signal(false);
  protected readonly searching = signal(false);
  protected readonly name = customerName;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Solo cuenta la respuesta de la última búsqueda; las anteriores llegan tarde y se ignoran. */
  private latest = 0;

  protected onType(text: string): void {
    this.selected.set(null);
    this.text.set(text);
    clearTimeout(this.timer);
    const query = text.trim();
    if (!query) {
      this.options.set([]);
      this.open.set(false);
      return;
    }
    this.timer = setTimeout(() => this.search(query), 300);
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.options().length;
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault();
      this.open.set(true);
      this.active.set((this.active() + 1) % count);
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault();
      this.active.set((this.active() - 1 + count) % count);
    } else if (event.key === 'Enter' && this.open() && this.active() >= 0) {
      event.preventDefault();
      this.pick(this.options()[this.active()]);
    } else if (event.key === 'Escape') {
      this.open.set(false);
    }
  }

  protected pick(customer: CustomerSummary): void {
    this.selected.set(customer);
    this.open.set(false);
    this.options.set([]);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  private async search(text: string): Promise<void> {
    const ticket = ++this.latest;
    this.searching.set(true);
    try {
      const result = await firstValueFrom(this.api.list({ text, page: 1, pageSize: 6 }));
      if (ticket !== this.latest) return;
      this.options.set(result.items);
      this.active.set(result.items.length ? 0 : -1);
      this.open.set(true);
    } catch {
      if (ticket === this.latest) this.options.set([]);
    } finally {
      if (ticket === this.latest) this.searching.set(false);
    }
  }
}
