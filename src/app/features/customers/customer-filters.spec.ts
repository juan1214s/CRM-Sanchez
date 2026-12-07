import { CUSTOMERS_PAGE_SIZE, extraFilterCount, toCustomerSearch } from './customer-filters';

describe('toCustomerSearch', () => {
  it('pasa los filtros válidos de la URL', () => {
    expect(
      toCustomerSearch({ text: ' ana ', status: 'blocked', tag: 'vip', trackingKey: 'utm_source', trackingValue: 'ig', minSpent: '500000', page: '3' }),
    ).toEqual({
      text: 'ana',
      status: 'blocked',
      tag: 'vip',
      trackingKey: 'utm_source',
      trackingValue: 'ig',
      minSpent: 500000,
      page: 3,
      pageSize: CUSTOMERS_PAGE_SIZE,
    });
  });

  it('ignora valores que la API rechazaría en vez de provocar un 400', () => {
    const search = toCustomerSearch({ status: 'deleted', minSpent: '-5', page: 'x' });
    expect(search.status).toBeUndefined();
    expect(search.minSpent).toBeUndefined();
    expect(search.page).toBe(1);
  });

  it('solo envía tracking si vienen la clave y el valor', () => {
    const search = toCustomerSearch({ trackingKey: 'utm_source' });
    expect(search.trackingKey).toBeUndefined();
    expect(search.trackingValue).toBeUndefined();
  });

  it('acepta un gasto mínimo de cero', () => {
    expect(toCustomerSearch({ minSpent: '0' }).minSpent).toBe(0);
  });

  it('cuenta los filtros extra activos', () => {
    expect(extraFilterCount(toCustomerSearch({ tag: 'vip', minSpent: '0', text: 'ana' }))).toBe(2);
  });
});
