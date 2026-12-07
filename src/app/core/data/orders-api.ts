import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Order, OrderSearch, OrderStatus, OrderSummary } from '../api/order-types';
import { PagedResult, toQueryParams } from '../api/paging';

/**
 * Fachada de /api/orders. Las órdenes las crea la tienda en línea con su API key; desde el
 * dashboard solo se consultan y se cambia su estado.
 */
@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);

  list(search: OrderSearch): Observable<PagedResult<OrderSummary>> {
    return this.http.get<PagedResult<OrderSummary>>('/api/orders', { params: toQueryParams(search) });
  }

  get(id: number): Observable<Order> {
    return this.http.get<Order>(`/api/orders/${id}`);
  }

  changeStatus(id: number, status: OrderStatus): Observable<Order> {
    return this.http.post<Order>(`/api/orders/${id}/status`, { status });
  }
}
