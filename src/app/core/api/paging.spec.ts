import { pageCount, toQueryParams } from './paging';

describe('toQueryParams', () => {
  it('omite vacíos, null y undefined, y recorta espacios', () => {
    const params = toQueryParams({ text: '  ana ', status: '', tag: undefined, minSpent: null, page: 2 });
    expect(params.keys()).toEqual(['text', 'page']);
    expect(params.get('text')).toBe('ana');
    expect(params.get('page')).toBe('2');
  });

  it('conserva el cero', () => {
    expect(toQueryParams({ minSpent: 0 }).get('minSpent')).toBe('0');
  });
});

describe('pageCount', () => {
  it('redondea hacia arriba y nunca da menos de 1', () => {
    expect(pageCount({ total: 25, pageSize: 12 })).toBe(3);
    expect(pageCount({ total: 0, pageSize: 12 })).toBe(1);
  });
});
