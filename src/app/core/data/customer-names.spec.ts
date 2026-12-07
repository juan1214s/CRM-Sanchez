import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeDetail } from '../../testing/customer-fakes';
import { fakeAccount, problem } from '../../testing/fakes';
import { AuthSession } from '../auth/auth-session';
import { CustomerNames } from './customer-names';

describe('CustomerNames', () => {
  let names: CustomerNames;
  let http: HttpTestingController;
  let session: AuthSession;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    names = TestBed.inject(CustomerNames);
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AuthSession);
    const loaded = session.ensureLoaded();
    http.expectOne('/api/me').flush(fakeAccount());
    await loaded;
  });

  afterEach(() => http.verify());

  it('pide cada cliente una sola vez y comparte el resultado', () => {
    const first = names.name(7);
    const second = names.name(7);
    http.expectOne('/api/customers/7').flush(fakeDetail());

    expect(first()).toBe('Laura Gómez');
    expect(second).toBe(first);
  });

  it('usa el email si el cliente no tiene nombre', () => {
    const name = names.name(7);
    http.expectOne('/api/customers/7').flush(fakeDetail({ firstName: null, lastName: null }));
    expect(name()).toBe('laura@correo.com');
  });

  it('marca como eliminado un 404 y no lo vuelve a pedir', () => {
    const name = names.name(9);
    const { body, init } = problem(404, 'Cliente no encontrado.');
    http.expectOne('/api/customers/9').flush(body, init);

    expect(name()).toEqual({ deleted: true });
    names.name(9);
    http.expectNone('/api/customers/9');
  });

  it('no recuerda un error de red: la próxima vez lo vuelve a pedir', () => {
    names.name(7);
    http.expectOne('/api/customers/7').error(new ProgressEvent('error'));
    names.name(7);
    http.expectOne('/api/customers/7').flush(fakeDetail());
  });

  it('si entra alguien de otra empresa, no reutiliza nombres de la anterior', async () => {
    names.name(7);
    http.expectOne('/api/customers/7').flush(fakeDetail());

    session.forget();
    const login = session.login({ email: 'otro@empresa.com', password: 'una frase larga' });
    http.expectOne('/auth/login').flush({ ...fakeAccount(), accountId: 2, name: 'Otra empresa' });
    await login;

    const name = names.name(7);
    expect(name()).toBeNull();
    http.expectOne('/api/customers/7').flush(fakeDetail({ firstName: 'Pedro', lastName: 'Ruiz' }));
    expect(name()).toBe('Pedro Ruiz');
  });
});
