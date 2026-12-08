import { ORDER_STATUSES, OrderSearch, OrderStatus } from '../../core/api/order-types';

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
export type DateRange = 'today' | '7d' | '30d' | 'month' | 'custom';

export const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '30d', label: 'Últimos 30 días' },
  { value: 'month', label: 'Este mes' },
  { value: 'custom', label: 'Personalizado' },
];

/** Los filtros del panel "Más filtros"; también son las claves que borra "Quitar filtros". */
export const EXTRA_FILTER_KEYS = ['externalId', 'paymentReference', 'firstName', 'lastName', 'email', 'phone'] as const;

export const ORDERS_PAGE_SIZE = 20;
/** El mismo límite que la API: un texto más largo responde 400. */
const TEXT_MAX = 100;

/**
 * Convierte los query params de la URL en filtros válidos para la API.
 *
 * La URL la puede escribir cualquiera, así que cada valor se valida antes de mandarlo: un estado
 * desconocido, una fecha inválida, un rango invertido o un teléfono sin dígitos se ignoran en vez
 * de provocar un 400.
 *
 * Los rangos se calculan en la hora local de quien mira ("hoy" es su hoy) y se mandan con su zona;
 * la API compara el instante. Se calculan al consultar, así que un enlace con `range=today`
 * siempre significa el día en que se abre.
 */
export function toOrderSearch(p: OrderFilterParams, now = new Date()): OrderSearch {
  const page = Number(p.page);
  const statuses = toStatuses(p.status);
  const range = dateRange(p, now);
  const field = toDateField(p.dateField);
  const phone = clean(p.phone);
  return {
    q: clean(p.q),
    status: statuses.length > 0 ? statuses.join(',') : undefined,
    externalId: clean(p.externalId),
    paymentReference: clean(p.paymentReference),
    firstName: clean(p.firstName),
    lastName: clean(p.lastName),
    email: clean(p.email),
    phone: phone && /\d/.test(phone) ? phone : undefined,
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

export function toDateRange(value: string | undefined): DateRange | undefined {
  return DATE_RANGES.some((r) => r.value === value) ? (value as DateRange) : undefined;
}

/** Cuántos filtros del panel "Más filtros" están activos (para mostrarlo en el botón). */
export function extraFilterCount(search: OrderSearch): number {
  return EXTRA_FILTER_KEYS.filter((key) => search[key] !== undefined).length;
}

/** Si hay algún filtro activo: cambia el mensaje de la tabla vacía. */
export function hasAnyFilter(search: OrderSearch): boolean {
  return Object.entries(search).some(([key, value]) => key !== 'page' && key !== 'pageSize' && value !== undefined);
}

/** Rango [from, to) en ISO 8601 con la zona local, o undefined si no hay uno válido. */
function dateRange(p: OrderFilterParams, now: Date): { from?: string; to?: string } | undefined {
  const today = startOfDay(now);
  switch (toDateRange(p.range)) {
    case 'today':
      return span(today, addDays(today, 1));
    case '7d':
      return span(addDays(today, -6), addDays(today, 1));
    case '30d':
      return span(addDays(today, -29), addDays(today, 1));
    case 'month':
      return span(new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 1));
    case 'custom': {
      const from = parseDay(p.from);
      const last = parseDay(p.to);
      // El último día cuenta entero: el límite excluido es el día siguiente a las 00:00.
      const to = last ? addDays(last, 1) : undefined;
      if (!from && !to) return undefined;
      if (from && to && from >= to) return undefined;
      return { from: from ? toLocalIso(from) : undefined, to: to ? toLocalIso(to) : undefined };
    }
    default:
      return undefined;
  }
}

function span(from: Date, to: Date): { from: string; to: string } {
  return { from: toLocalIso(from), to: toLocalIso(to) };
}

/** `YYYY-MM-DD` como medianoche local; null si no es una fecha real (por ejemplo 2026-02-30). */
export function parseDay(value: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(year, month, day);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
}

/** Fecha local como `2026-12-01T00:00:00-05:00`: el instante exacto y la zona de quien mira. */
export function toLocalIso(date: Date): string {
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`
  );
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Con el constructor por partes, no sumando milisegundos: un día con cambio de horario no mide 24 h.
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, TEXT_MAX) : undefined;
}
