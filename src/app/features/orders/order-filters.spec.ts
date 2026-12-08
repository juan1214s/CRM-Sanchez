import { parseDay, toLocalIso } from '../../shared/date-range';
import { extraFilterCount, hasAnyFilter, toOrderSearch, toStatuses } from './order-filters';

// Miércoles 10 de diciembre de 2026, 15:30 hora local.
const NOW = new Date(2026, 11, 10, 15, 30);
const local = (y: number, m: number, d: number) => toLocalIso(new Date(y, m - 1, d));

describe('toOrderSearch', () => {
  it('sin parámetros solo pide la primera página', () => {
    expect(toOrderSearch({}, NOW)).toEqual(expect.objectContaining({ page: 1, pageSize: 20, status: undefined, placedFrom: undefined }));
    expect(hasAnyFilter(toOrderSearch({}, NOW))).toBe(false);
  });

  it('acepta varios estados, ignora los desconocidos y los repetidos', () => {
    expect(toOrderSearch({ status: 'shipped,perdida,paid,paid' }, NOW).status).toBe('paid,shipped');
    expect(toOrderSearch({ status: 'perdida' }, NOW).status).toBeUndefined();
    expect(toStatuses(undefined)).toEqual([]);
  });

  it('recorta textos, descarta los vacíos y limita a 100 caracteres', () => {
    const search = toOrderSearch({ q: '  gómez ', firstName: '   ', lastName: 'x'.repeat(150) }, NOW);
    expect(search.q).toBe('gómez');
    expect(search.firstName).toBeUndefined();
    expect(search.lastName).toHaveLength(100);
  });

  it('ignora un teléfono sin dígitos, que la API rechazaría', () => {
    expect(toOrderSearch({ phone: 'sin número' }, NOW).phone).toBeUndefined();
    expect(toOrderSearch({ phone: '(300) 123' }, NOW).phone).toBe('(300) 123');
  });

  it('hoy va de las 00:00 locales a las 00:00 del día siguiente', () => {
    const search = toOrderSearch({ range: 'today' }, NOW);
    expect(search.placedFrom).toBe(local(2026, 12, 10));
    expect(search.placedTo).toBe(local(2026, 12, 11));
  });

  it('últimos 7 días incluye hoy; este mes va hasta el primer día del siguiente', () => {
    expect(toOrderSearch({ range: '7d' }, NOW).placedFrom).toBe(local(2026, 12, 4));
    const month = toOrderSearch({ range: 'month' }, NOW);
    expect(month.placedFrom).toBe(local(2026, 12, 1));
    expect(month.placedTo).toBe(local(2027, 1, 1));
  });

  it('el rango puede filtrar por fecha de modificación', () => {
    const search = toOrderSearch({ range: 'today', dateField: 'updated' }, NOW);
    expect(search.placedFrom).toBeUndefined();
    expect(search.updatedFrom).toBe(local(2026, 12, 10));
  });

  it('personalizado cuenta el último día entero y acepta un solo extremo', () => {
    const both = toOrderSearch({ range: 'custom', from: '2026-11-01', to: '2026-11-30' }, NOW);
    expect(both.placedFrom).toBe(local(2026, 11, 1));
    expect(both.placedTo).toBe(local(2026, 12, 1));
    const onlyFrom = toOrderSearch({ range: 'custom', from: '2026-11-01' }, NOW);
    expect(onlyFrom.placedFrom).toBe(local(2026, 11, 1));
    expect(onlyFrom.placedTo).toBeUndefined();
  });

  it('ignora un rango invertido o con fechas inválidas', () => {
    expect(toOrderSearch({ range: 'custom', from: '2026-11-30', to: '2026-11-01' }, NOW).placedFrom).toBeUndefined();
    expect(toOrderSearch({ range: 'custom', from: '2026-02-30' }, NOW).placedFrom).toBeUndefined();
    expect(toOrderSearch({ range: 'siempre' }, NOW).placedFrom).toBeUndefined();
    expect(parseDay('01/11/2026')).toBeNull();
  });

  it('una página inválida vuelve a la 1', () => {
    expect(toOrderSearch({ page: '-2' }, NOW).page).toBe(1);
    expect(toOrderSearch({ page: '3' }, NOW).page).toBe(3);
  });

  it('cuenta los filtros del panel "Más filtros"', () => {
    const search = toOrderSearch({ externalId: 'SHOP-1', email: 'ana@', q: 'gómez', status: 'paid' }, NOW);
    expect(extraFilterCount(search)).toBe(2);
    expect(hasAnyFilter(search)).toBe(true);
  });
});

describe('toLocalIso', () => {
  it('escribe la zona como ±HH:MM', () => {
    expect(toLocalIso(new Date(2026, 0, 2, 3, 4, 5))).toMatch(/^2026-01-02T03:04:05[+-]\d{2}:\d{2}$/);
  });
});
