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

/** Lo que comparten el listado (OrderSummaryResponse) y el detalle (OrderResponse). */
interface OrderBase {
  id: number;
  customerId: number;
  externalId: string;
  status: OrderStatus;
  currency: string;
  total: number;
  placedAt: string;
}

/** Orden en el listado: suma la última modificación y quién compró, sin ítems. */
export interface OrderSummary extends OrderBase {
  /** Último cambio de la orden (por ejemplo, de estado). */
  updatedAt: string;
  /** Email actual del cliente, leído de customers al consultar. */
  customerEmail: string;
  /** Nombre y apellido actuales del cliente; null si no tiene ninguno. */
  customerName: string | null;
  /** El cliente fue borrado: la orden se sigue mostrando como venta real. */
  customerDeleted: boolean;
}

export interface OrderItem {
  sku: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/** Detalle de la orden (GET /api/orders/{id}). */
export interface Order extends OrderBase {
  subtotal: number;
  tax: number;
  shippingCost: number;
  discountTotal: number;
  paymentReference: string | null;
  items: OrderItem[];
}

/**
 * Filtros de GET /api/orders, todos opcionales y combinados con Y. Los textos de cliente son
 * parciales y sin distinguir mayúsculas; externalId y paymentReference son exactos. Las fechas
 * van en ISO 8601 con zona: from incluido, to excluido.
 */
export interface OrderSearch {
  /** Búsqueda rápida: solo dígitos = id del cliente; con "@" = email; si no = apellido. */
  q?: string;
  customerId?: number;
  externalId?: string;
  paymentReference?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  /** Uno o varios estados separados por coma, por ejemplo "paid,shipped". */
  status?: string;
  placedFrom?: string;
  placedTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
  page?: number;
  pageSize?: number;
}
