import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CustomersApi } from './customers-api';

describe('CustomersApi', () => {
  let api: CustomersApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CustomersApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista sin mandar filtros vacíos', () => {
    void firstValueFrom(api.list({ text: 'ana', status: undefined, tag: '', page: 1, pageSize: 12 }));
    const req = http.expectOne((r) => r.url === '/api/customers');
    expect(req.request.params.toString()).toBe('text=ana&page=1&pageSize=12');
    req.flush({ items: [], page: 1, pageSize: 12, total: 0 });
  });

  it('codifica el nombre de la etiqueta al quitarla', () => {
    void firstValueFrom(api.removeTag(7, 'cliente/vip nuevo'));
    const req = http.expectOne('/api/customers/7/tags/cliente%2Fvip%20nuevo');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('reemplaza el tracking con el objeto completo', () => {
    void firstValueFrom(api.replaceTracking(7, { utm_source: 'ig' }));
    const req = http.expectOne('/api/customers/7/tracking');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ tracking: { utm_source: 'ig' } });
    req.flush({});
  });

  it('nunca manda credenciales a otro origen: todas las rutas son relativas', () => {
    void firstValueFrom(api.get(7));
    void firstValueFrom(api.tags());
    const requests = http.match(() => true);
    expect(requests.map((r) => r.request.url)).toEqual(['/api/customers/7', '/api/tags']);
    requests.forEach((r) => r.flush({}));
  });
});
