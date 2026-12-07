import { HttpErrorResponse } from '@angular/common/http';
import { problemMessage, problemStatus } from './problem';

describe('problemMessage', () => {
  it('usa el title de un ProblemDetails de la API', () => {
    const error = new HttpErrorResponse({ status: 409, error: { title: 'Ya existe un cliente con el email a@b.co.', status: 409 } });
    expect(problemMessage(error, 'otro')).toBe('Ya existe un cliente con el email a@b.co.');
  });

  it('usa el mensaje de respaldo si no hay title', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 500, error: 'stack trace…' }), 'Algo falló.')).toBe('Algo falló.');
    expect(problemMessage(new HttpErrorResponse({ status: 400, error: { title: '  ' } }), 'Algo falló.')).toBe('Algo falló.');
  });

  it('nunca muestra el texto de una excepción que no viene de la API', () => {
    expect(problemMessage(new Error('Cannot read properties of undefined'), 'Algo falló.')).toBe('Algo falló.');
  });

  it('explica el error de red (status 0)', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 0 }), 'x')).toContain('No pudimos conectar');
  });
});

describe('problemStatus', () => {
  it('devuelve el código HTTP o null', () => {
    expect(problemStatus(new HttpErrorResponse({ status: 401 }))).toBe(401);
    expect(problemStatus(new Error('x'))).toBeNull();
  });
});
