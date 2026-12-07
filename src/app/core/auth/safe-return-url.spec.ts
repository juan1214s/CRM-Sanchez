import { safeReturnUrl } from './safe-return-url';

describe('safeReturnUrl', () => {
  it('acepta rutas internas, con query y fragmento', () => {
    expect(safeReturnUrl('/tareas')).toBe('/tareas');
    expect(safeReturnUrl('/clientes/12?tab=notas#x')).toBe('/clientes/12?tab=notas#x');
  });

  it.each([
    ['https://sitio-falso.com', 'una URL absoluta'],
    ['//sitio-falso.com', 'una URL relativa al protocolo'],
    ['/\\sitio-falso.com', 'una barra invertida que el navegador lee como //'],
    ['javascript:alert(1)', 'un esquema javascript'],
    ['/\tjavascript:alert(1)', 'un carácter de control escondido'],
    ['clientes', 'una ruta sin barra inicial'],
    ['/login?returnUrl=/x', 'el propio login (bucle)'],
    ['/invitacion', 'la pantalla de invitación'],
  ])('rechaza %s (%s)', (candidate) => {
    expect(safeReturnUrl(candidate)).toBe('/clientes');
  });

  it('usa el valor por defecto si no hay candidato', () => {
    expect(safeReturnUrl(undefined)).toBe('/clientes');
    expect(safeReturnUrl('', '/mi-cuenta')).toBe('/mi-cuenta');
  });
});
