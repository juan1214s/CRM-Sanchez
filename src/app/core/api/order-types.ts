/** Contratos de la API para órdenes (OrderDtos.cs; docs/api/ordenes.md de la API). */

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded'];

/**
 * Transiciones que acepta la API (OrderStatusRules.cs; tabla en docs/api/ordenes.md).
 * El front solo ofrece estos botones; la API vuelve a comprobarlo y responde 400 a lo demás.
 * `cancelled` y `refunded` son finales.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

/** Estados a los que no se puede volver: piden confirmación antes de aplicarlos. */
export const FINAL_ORDER_STATUSES: readonly OrderStatus[] = ['cancelled', 'refunded'];

export interface OrderSummary {
  id: number;
  customerId: number;
  externalId: string;
  status: OrderStatus;
  currency: string;
  total: number;
  placedAt: string;
}

export interface OrderItem {
  sku: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order extends OrderSummary {
  subtotal: number;
  tax: number;
  shippingCost: number;
  discountTotal: number;
  paymentReference: string | null;
  items: OrderItem[];
}

export interface OrderSearch {
  customerId?: number;
  status?: OrderStatus;
  page?: number;
  pageSize?: number;
}
