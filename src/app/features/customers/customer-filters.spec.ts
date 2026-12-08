import { toLocalIso } from '../../shared/date-range';
import { CUSTOMERS_PAGE_SIZE, extraFilterCount, hasAnyFilter, toCustomerSearch } from './customer-filters';

const NOW = new Date(2026, 11, 10, 15, 30);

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

  it('cuenta los filtros extra activos; un rango de gasto cuenta como uno', () => {
    expect(extraFilterCount(toCustomerSearch({ tag: 'vip', minSpent: '0', text: 'ana' }))).toBe(2);
    expect(extraFilterCount(toCustomerSearch({ minSpent: '1', maxSpent: '9', phone: '300', consent: 'no' }))).toBe(3);
  });

  it('un texto de solo dígitos busca por id con q', () => {
    expect(toCustomerSearch({ text: ' 42 ' })).toEqual(expect.objectContaining({ q: '42', text: undefined }));
    expect(toCustomerSearch({ text: 'ana42' })).toEqual(expect.objectContaining({ q: undefined, text: 'ana42' }));
  });

  it('recorta los textos a 100 caracteres, como la API', () => {
    expect(toCustomerSearch({ text: 'x'.repeat(150), lastName: 'y'.repeat(150) }).text).toHaveLength(100);
    expect(toCustomerSearch({ lastName: 'y'.repeat(150) }).lastName).toHaveLength(100);
  });

  it('ignora un teléfono sin dígitos y un consentimiento desconocido', () => {
    const search = toCustomerSearch({ phone: 'sin número', consent: 'quizás' });
    expect(search.phone).toBeUndefined();
    expect(search.marketingConsent).toBeUndefined();
    expect(toCustomerSearch({ consent: 'no' }).marketingConsent).toBe(false);
  });

  it('descarta un rango de gasto invertido o negativo', () => {
    expect(toCustomerSearch({ minSpent: '500', maxSpent: '100' })).toEqual(expect.objectContaining({ minSpent: undefined, maxSpent: undefined }));
    expect(toCustomerSearch({ maxSpent: '-3' }).maxSpent).toBeUndefined();
    expect(toCustomerSearch({ maxSpent: '0' }).maxSpent).toBe(0);
  });

  it('el rango va a la fecha elegida: alta por defecto, modificación o última compra', () => {
    const today = { from: toLocalIso(new Date(2026, 11, 10)), to: toLocalIso(new Date(2026, 11, 11)) };
    expect(toCustomerSearch({ range: 'today' }, NOW)).toEqual(expect.objectContaining({ createdFrom: today.from, createdTo: today.to }));
    expect(toCustomerSearch({ range: 'today', dateField: 'updated' }, NOW).updatedFrom).toBe(today.from);
    const lastOrder = toCustomerSearch({ range: 'today', dateField: 'lastOrder' }, NOW);
    expect(lastOrder.lastOrderFrom).toBe(today.from);
    expect(lastOrder.createdFrom).toBeUndefined();
  });

  it('sabe si hay algún filtro activo', () => {
    expect(hasAnyFilter(toCustomerSearch({ page: '2' }))).toBe(false);
    expect(hasAnyFilter(toCustomerSearch({ range: 'month' }, NOW))).toBe(true);
  });
});
