import { ORDER_STATUSES, OrderSearch, OrderStatus } from '../../core/api/order-types';
import { dateRangeBounds } from '../../shared/date-range';
import { cleanPhone, cleanText as clean } from '../../shared/search-text';

/** Query params del listado de órdenes tal como llegan en la URL: todo texto, todo opcional. */
export interface OrderFilterParams {
  q?: string;
  status?: string;
  /** Qué fecha filtra el rango: la de compra (por defecto) o la de modificación. */
  dateField?: string;
  /** Rango rápido; `custom` usa `from` y `to`. */
  range?: string;
  /** Primer día del rango personalizado, `YYYY-MM-DD`, incluido. */
  from?: string;
  /** Último día del rango personalizado, `YYYY-MM-DD`, incluido. */
  to?: string;
  externalId?: string;
  paymentReference?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  page?: string;
}

export type DateField = 'placed' | 'updated';

/** Los filtros del panel "Más filtros"; también son las claves que borra "Quitar filtros". */
export const EXTRA_FILTER_KEYS = ['externalId', 'paymentReference', 'firstName', 'lastName', 'email', 'phone'] as const;

export const ORDERS_PAGE_SIZE = 20;

/**
 * Convierte los query params de la URL en filtros válidos para la API.
 *
 * La URL la puede escribir cualquiera, así que cada valor se valida antes de mandarlo: un estado
 * desconocido, una fecha inválida, un rango invertido o un teléfono sin dígitos se ignoran en vez
 * de provocar un 400.
 *
 * Los rangos salen de shared/date-range: hora local de quien mira, enviados con su zona.
 */
export function toOrderSearch(p: OrderFilterParams, now = new Date()): OrderSearch {
  const page = Number(p.page);
  const statuses = toStatuses(p.status);
  const range = dateRangeBounds(p.range, p.from, p.to, now);
  const field = toDateField(p.dateField);
  return {
    q: clean(p.q),
    status: statuses.length > 0 ? statuses.join(',') : undefined,
    externalId: clean(p.externalId),
    paymentReference: clean(p.paymentReference),
    firstName: clean(p.firstName),
    lastName: clean(p.lastName),
    email: clean(p.email),
    phone: cleanPhone(p.phone),
    placedFrom: field === 'placed' ? range?.from : undefined,
    placedTo: field === 'placed' ? range?.to : undefined,
    updatedFrom: field === 'updated' ? range?.from : undefined,
    updatedTo: field === 'updated' ? range?.to : undefined,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: ORDERS_PAGE_SIZE,
  };
}

/** Los estados válidos de la URL (`status=paid,shipped`), sin repetidos y en el orden de siempre. */
export function toStatuses(value: string | undefined): OrderStatus[] {
  const asked = new Set((value ?? '').split(',').map((s) => s.trim()));
  return ORDER_STATUSES.filter((s) => asked.has(s));
}

export function toDateField(value: string | undefined): DateField {
  return value === 'updated' ? 'updated' : 'placed';
}

/** Cuántos filtros del panel "Más filtros" están activos (para mostrarlo en el botón). */
export function extraFilterCount(search: OrderSearch): number {
  return EXTRA_FILTER_KEYS.filter((key) => search[key] !== undefined).length;
}

/** Si hay algún filtro activo: cambia el mensaje de la tabla vacía. */
export function hasAnyFilter(search: OrderSearch): boolean {
  return Object.entries(search).some(([key, value]) => key !== 'page' && key !== 'pageSize' && value !== undefined);
}
