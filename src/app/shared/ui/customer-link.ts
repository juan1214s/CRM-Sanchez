import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerNames } from '../../core/data/customer-names';

/**
 * Nombre de un cliente a partir de su id, con enlace a su ficha. Lo usan Tareas y Órdenes.
 * Mientras se resuelve muestra "Cliente #id"; si el cliente fue borrado, lo dice sin enlace.
 */
@Component({
  selector: 'app-customer-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (deleted()) {
      <span class="text-muted">Cliente eliminado</span>
    } @else {
      <a [routerLink]="['/clientes', customerId()]" class="text-ink hover:underline">{{ label() }}</a>
    }
  `,
})
export class CustomerLink {
  private readonly names = inject(CustomerNames);

  readonly customerId = input.required<number>();

  private readonly state = computed(() => this.names.name(this.customerId())());
  protected readonly deleted = computed(() => typeof this.state() === 'object' && this.state() !== null);
  protected readonly label = computed(() => {
    const s = this.state();
    return typeof s === 'string' ? s : `Cliente #${this.customerId()}`;
  });
}
