import { AddressType, CustomerStatus } from '../../core/api/customer-types';
import { OrderStatus } from '../../core/api/order-types';

/** Textos en español para los valores que la API devuelve en inglés. */

export const CUSTOMER_STATUS_LABEL: Record<CustomerStatus, string> = {
  active: 'Activo',
  blocked: 'Bloqueado',
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  paid: 'Pagada',
  shipped: 'Enviada',
  delivered: 'Entregada',
  cancelled: 'Cancelada',
  refunded: 'Reembolsada',
};

/**
 * Colores de cada estado de orden: fondo y texto. Se distinguen también por claridad, no solo
 * por tono, para quien no distingue colores.
 */
export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  pending: 'bg-warn-soft text-warn',
  paid: 'bg-ok-soft text-ok',
  shipped: 'bg-[#e2e6f6] text-[#2f3f99]',
  delivered: 'bg-[#ece6dd] text-[#4a3e37]',
  cancelled: 'bg-[#eeeeee] text-[#555555]',
  refunded: 'bg-[#f3dcd5] text-[#8a2c15]',
};

export const ADDRESS_TYPE_LABEL: Record<AddressType, string> = {
  shipping: 'Envío',
  billing: 'Facturación',
};

/** Nombre para mostrar: "Nombre Apellido", o el email si no hay nombre. */
export function customerName(c: { firstName: string | null; lastName: string | null; email: string }): string {
  const name = [c.firstName, c.lastName].filter((part) => part && part.trim()).join(' ');
  return name || c.email;
}
