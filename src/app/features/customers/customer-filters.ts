import { CustomerSearch, CustomerStatus } from '../../core/api/customer-types';

/** Query params del listado tal como llegan en la URL: todo texto, todo opcional. */
export interface CustomerFilterParams {
  text?: string;
  status?: string;
  tag?: string;
  trackingKey?: string;
  trackingValue?: string;
  minSpent?: string;
  page?: string;
}

export const CUSTOMERS_PAGE_SIZE = 12;

/**
 * Convierte los query params de la URL en filtros válidos para la API.
 *
 * La URL la puede escribir cualquiera, así que cada valor se valida antes de mandarlo: un
 * `status` desconocido, un `minSpent` negativo o un `page` que no es número se ignoran en vez
 * de provocar un 400. El tracking solo se envía si vienen la clave y el valor, como exige la API.
 */
export function toCustomerSearch(p: CustomerFilterParams): CustomerSearch {
  const status: CustomerStatus | undefined = p.status === 'active' || p.status === 'blocked' ? p.status : undefined;
  const minSpent = Number(p.minSpent);
  const page = Number(p.page);
  const hasTracking = !!p.trackingKey?.trim() && !!p.trackingValue?.trim();
  return {
    text: clean(p.text),
    status,
    tag: clean(p.tag),
    trackingKey: hasTracking ? clean(p.trackingKey) : undefined,
    trackingValue: hasTracking ? clean(p.trackingValue) : undefined,
    minSpent: p.minSpent && Number.isFinite(minSpent) && minSpent >= 0 ? minSpent : undefined,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: CUSTOMERS_PAGE_SIZE,
  };
}

/** Cuántos filtros del panel "Más filtros" están activos (para mostrarlo en el botón). */
export function extraFilterCount(search: CustomerSearch): number {
  return [search.tag, search.trackingKey, search.minSpent].filter((v) => v !== undefined).length;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 200) : undefined;
}
