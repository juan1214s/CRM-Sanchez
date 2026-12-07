/** Contratos de la API para órdenes (OrderDtos.cs; docs/api/ordenes.md de la API). */

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded'];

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
