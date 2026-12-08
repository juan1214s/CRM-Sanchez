import { CustomerSearch, CustomerStatus } from '../../core/api/customer-types';
import { dateRangeBounds } from '../../shared/date-range';
import { cleanPhone, cleanText } from '../../shared/search-text';

/** Query params del listado tal como llegan en la URL: todo texto, todo opcional. */
export interface CustomerFilterParams {
  text?: string;
  status?: string;
  tag?: string;
  trackingKey?: string;
  trackingValue?: string;
  minSpent?: string;
  maxSpent?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  /** `yes` o `no`: acepta marketing o no. */
  consent?: string;
  /** Qué fecha filtra el rango: alta (por defecto), modificación o última compra. */
  dateField?: string;
  /** Rango rápido; `custom` usa `from` y `to` (días `YYYY-MM-DD`, ambos incluidos). */
  range?: string;
  from?: string;
  to?: string;
  page?: string;
}

export type CustomerDateField = 'created' | 'updated' | 'lastOrder';

export const CUSTOMER_DATE_FIELDS: { value: CustomerDateField; label: string }[] = [
  { value: 'created', label: 'Fecha de alta' },
  { value: 'updated', label: 'Fecha de modificación' },
  { value: 'lastOrder', label: 'Última compra' },
];

/** Los filtros del panel "Más filtros"; también son las claves que borra "Quitar filtros". */
export const EXTRA_FILTER_KEYS = [
  'tag',
  'trackingKey',
  'trackingValue',
  'minSpent',
  'maxSpent',
  'firstName',
  'lastName',
  'email',
  'phone',
  'consent',
] as const;

export const CUSTOMERS_PAGE_SIZE = 12;

/**
 * Convierte los query params de la URL en filtros válidos para la API.
 *
 * La URL la puede escribir cualquiera, así que cada valor se valida antes de mandarlo: un
 * `status` desconocido, un gasto negativo o un rango de gasto invertido, una fecha inválida, un
 * teléfono sin dígitos o un `page` que no es número se ignoran en vez de provocar un 400. El
 * tracking solo se envía si vienen la clave y el valor, como exige la API.
 *
 * El buscador principal manda `text` (email, nombre o apellido). Si lo escrito son solo dígitos,
 * va como `q`, que la API interpreta como id del cliente: así se encuentra a alguien por su número.
 */
export function toCustomerSearch(p: CustomerFilterParams, now = new Date()): CustomerSearch {
  const status: CustomerStatus | undefined = p.status === 'active' || p.status === 'blocked' ? p.status : undefined;
  const page = Number(p.page);
  const hasTracking = !!p.trackingKey?.trim() && !!p.trackingValue?.trim();
  const text = cleanText(p.text);
  const isId = !!text && /^\d{1,18}$/.test(text);
  let minSpent = toAmount(p.minSpent);
  let maxSpent = toAmount(p.maxSpent);
  if (minSpent !== undefined && maxSpent !== undefined && minSpent > maxSpent) minSpent = maxSpent = undefined;
  const range = dateRangeBounds(p.range, p.from, p.to, now);
  const field = toCustomerDateField(p.dateField);
  return {
    text: isId ? undefined : text,
    q: isId ? text : undefined,
    firstName: cleanText(p.firstName),
    lastName: cleanText(p.lastName),
    email: cleanText(p.email),
    phone: cleanPhone(p.phone),
    status,
    tag: cleanText(p.tag),
    marketingConsent: p.consent === 'yes' ? true : p.consent === 'no' ? false : undefined,
    trackingKey: hasTracking ? cleanText(p.trackingKey) : undefined,
    trackingValue: hasTracking ? p.trackingValue!.trim().slice(0, 500) : undefined,
    createdFrom: field === 'created' ? range?.from : undefined,
    createdTo: field === 'created' ? range?.to : undefined,
    updatedFrom: field === 'updated' ? range?.from : undefined,
    updatedTo: field === 'updated' ? range?.to : undefined,
    lastOrderFrom: field === 'lastOrder' ? range?.from : undefined,
    lastOrderTo: field === 'lastOrder' ? range?.to : undefined,
    minSpent,
    maxSpent,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: CUSTOMERS_PAGE_SIZE,
  };
}

export function toCustomerDateField(value: string | undefined): CustomerDateField {
  return value === 'updated' || value === 'lastOrder' ? value : 'created';
}

/** Cuántos filtros del panel "Más filtros" están activos (para mostrarlo en el botón). */
export function extraFilterCount(search: CustomerSearch): number {
  return [
    search.tag,
    search.trackingKey,
    search.minSpent ?? search.maxSpent,
    search.firstName,
    search.lastName,
    search.email,
    search.phone,
    search.marketingConsent,
  ].filter((v) => v !== undefined).length;
}

/** Si hay algún filtro activo: distingue "no hay clientes" de "ningún cliente coincide". */
export function hasAnyFilter(search: CustomerSearch): boolean {
  return Object.entries(search).some(([key, value]) => key !== 'page' && key !== 'pageSize' && value !== undefined);
}

function toAmount(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
}
