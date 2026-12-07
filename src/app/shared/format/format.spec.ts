import { customerName } from './labels';
import { formatMoney } from './money-pipe';

describe('formatMoney', () => {
  it('formatea pesos sin decimales y con punto de miles', () => {
    expect(formatMoney(2480000, 'COP')).toBe('$ 2.480.000');
  });

  it('muestra los decimales cuando los hay', () => {
    expect(formatMoney(19.5, 'USD')).toContain('19,5');
  });
});

describe('customerName', () => {
  it('usa nombre y apellido, o el email si no hay nombre', () => {
    expect(customerName({ firstName: 'Laura', lastName: 'Gómez', email: 'l@x.com' })).toBe('Laura Gómez');
    expect(customerName({ firstName: ' ', lastName: null, email: 'l@x.com' })).toBe('l@x.com');
  });
});
