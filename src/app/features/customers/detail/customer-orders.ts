import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { pageCount } from '../../../core/api/paging';
import { CustomersApi } from '../../../core/data/customers-api';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '../../../shared/format/labels';
import { MoneyPipe } from '../../../shared/format/money-pipe';
import { AppButton } from '../../../shared/ui/button';

/** Órdenes del cliente (GET /api/customers/{id}/orders), de la más nueva a la más vieja. */
@Component({
  selector: 'app-customer-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MoneyPipe, AppButton],
  templateUrl: './customer-orders.html',
})
export class CustomerOrders {
  private readonly api = inject(CustomersApi);

  readonly customerId = input.required<number>();

  protected readonly page = signal(1);
  protected readonly orders = rxResource({
    params: () => ({ id: this.customerId(), page: this.page() }),
    stream: ({ params }) => this.api.orders(params.id, params.page, 10),
  });
  protected readonly pages = computed(() => (this.orders.hasValue() ? pageCount(this.orders.value()) : 1));
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly tone = ORDER_STATUS_TONE;
}
