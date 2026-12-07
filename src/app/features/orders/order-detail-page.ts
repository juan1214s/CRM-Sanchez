import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FINAL_ORDER_STATUSES, Order, ORDER_TRANSITIONS, OrderStatus } from '../../core/api/order-types';
import { problemMessage, problemStatus } from '../../core/api/problem';
import { OrdersApi } from '../../core/data/orders-api';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '../../shared/format/labels';
import { MoneyPipe } from '../../shared/format/money-pipe';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { CustomerLink } from '../../shared/ui/customer-link';

/** Texto del botón para pasar a cada estado. */
const ACTION_LABEL: Record<OrderStatus, string> = {
  pending: 'Marcar pendiente',
  paid: 'Marcar pagada',
  shipped: 'Marcar enviada',
  delivered: 'Marcar entregada',
  cancelled: 'Cancelar orden',
  refunded: 'Reembolsar',
};

/**
 * Detalle de una orden (GET /api/orders/{id}) con sus ítems, totales y los cambios de estado
 * permitidos (POST /api/orders/{id}/status).
 *
 * Solo se ofrecen las transiciones de ORDER_TRANSITIONS. Cancelar y reembolsar no tienen vuelta
 * atrás, así que piden confirmación.
 */
@Component({
  selector: 'app-order-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MoneyPipe, AppAlert, AppButton, CustomerLink],
  templateUrl: './order-detail-page.html',
})
export class OrderDetailPage {
  private readonly api = inject(OrdersApi);

  /** Parámetro de la ruta `/ordenes/:id`. */
  readonly id = input.required<string>();

  protected readonly orderId = computed(() => {
    const id = Number(this.id());
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  private readonly loaded = rxResource({
    params: () => this.orderId() ?? undefined,
    stream: ({ params }) => this.api.get(params),
  });
  protected readonly order = linkedSignal<Order | undefined>(() => (this.loaded.hasValue() ? this.loaded.value() : undefined));
  protected readonly notFound = computed(() => this.orderId() === null || problemStatus(this.loaded.error()) === 404);
  protected readonly loadError = computed(() =>
    this.loaded.error() && !this.notFound() ? problemMessage(this.loaded.error(), 'No pudimos cargar la orden.') : null,
  );

  protected readonly next = computed(() => (this.order() ? ORDER_TRANSITIONS[this.order()!.status] : []));
  protected readonly confirming = signal<OrderStatus | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly tone = ORDER_STATUS_TONE;
  protected readonly action = ACTION_LABEL;

  protected isFinal(status: OrderStatus): boolean {
    return FINAL_ORDER_STATUSES.includes(status);
  }

  /** Los estados finales primero piden confirmación; los demás se aplican directo. */
  protected request(status: OrderStatus): void {
    this.error.set(null);
    if (this.isFinal(status)) this.confirming.set(status);
    else void this.change(status);
  }

  protected async change(status: OrderStatus): Promise<void> {
    const order = this.order();
    if (!order || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.order.set(await firstValueFrom(this.api.changeStatus(order.id, status)));
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos cambiar el estado de la orden.'));
    } finally {
      this.busy.set(false);
      this.confirming.set(null);
    }
  }
}
