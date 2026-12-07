import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { OrdersApi } from '../../core/data/orders-api';
import { ORDER_STATUS_LABEL } from '../../shared/format/labels';
import { MoneyPipe } from '../../shared/format/money-pipe';

/** Panel "Últimas órdenes" del listado de clientes: las tres más recientes de la empresa. */
@Component({
  selector: 'app-latest-orders-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MoneyPipe],
  templateUrl: './latest-orders-panel.html',
})
export class LatestOrdersPanel {
  private readonly api = inject(OrdersApi);
  protected readonly orders = rxResource({ stream: () => this.api.list({ page: 1, pageSize: 3 }) });
  protected readonly label = ORDER_STATUS_LABEL;
}
