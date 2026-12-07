import { HttpParams } from '@angular/common/http';

/** Página de resultados (PagedResult<T> de la API). `total` cuenta todos, no solo esta página. */
export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** Número de páginas para un resultado; al menos 1, para poder decir "página 1 de 1". */
export function pageCount(result: Pick<PagedResult<unknown>, 'pageSize' | 'total'>): number {
  return Math.max(1, Math.ceil(result.total / Math.max(1, result.pageSize)));
}

/**
 * Convierte un objeto de filtros en query params, sin los vacíos. La API trata un parámetro
 * ausente como "sin filtro", pero uno vacío (`?status=`) como un valor inválido y responde 400.
 */
export function toQueryParams(filters: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text !== '') params = params.set(key, text);
  }
  return params;
}
