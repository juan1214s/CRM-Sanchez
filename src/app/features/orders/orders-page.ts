import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ORDER_STATUSES, OrderStatus } from '../../core/api/order-types';
import { pageCount } from '../../core/api/paging';
import { problemMessage } from '../../core/api/problem';
import { OrdersApi } from '../../core/data/orders-api';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '../../shared/format/labels';
import { MoneyPipe } from '../../shared/format/money-pipe';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { CustomerLink } from '../../shared/ui/customer-link';

const PAGE_SIZE = 20;

/**
 * Listado de órdenes de la empresa (GET /api/orders), de la más nueva a la más vieja, con
 * filtro de estado y paginación en la URL (`/ordenes?status=paid&page=2`).
 *
 * Las órdenes las crea la tienda con su API key; aquí solo se consultan.
 */
@Component({
  selector: 'app-orders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MoneyPipe, AppAlert, AppButton, CustomerLink],
  templateUrl: './orders-page.html',
})
export class OrdersPage {
  private readonly api = inject(OrdersApi);
  private readonly router = inject(Router);

  readonly status = input<string>();
  readonly page = input<string>();

  /** Un estado desconocido en la URL se ignora: la API respondería 400. */
  protected readonly statusFilter = computed(() => toOrderStatus(this.status()));
  protected readonly currentPage = computed(() => {
    const n = Number(this.page());
    return Number.isInteger(n) && n >= 1 ? n : 1;
  });
  protected readonly orders = rxResource({
    params: () => ({ status: this.statusFilter(), page: this.currentPage() }),
    stream: ({ params }) => this.api.list({ ...params, pageSize: PAGE_SIZE }),
  });
  protected readonly pages = computed(() => (this.orders.hasValue() ? pageCount(this.orders.value()) : 1));
  protected readonly error = computed(() =>
    this.orders.error() ? problemMessage(this.orders.error(), 'No pudimos cargar las órdenes.') : null,
  );

  protected readonly statuses = ORDER_STATUSES;
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly tone = ORDER_STATUS_TONE;

  protected pickStatus(status: OrderStatus | null): void {
    void this.router.navigate([], { queryParams: { status, page: null } });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], { queryParams: { page }, queryParamsHandling: 'merge' });
  }
}

export function toOrderStatus(value: string | undefined): OrderStatus | undefined {
  return ORDER_STATUSES.includes(value as OrderStatus) ? (value as OrderStatus) : undefined;
}
