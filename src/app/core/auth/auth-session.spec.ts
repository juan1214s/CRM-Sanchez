import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeAccount, problem } from '../../testing/fakes';
import { AuthSession } from './auth-session';

describe('AuthSession', () => {
  let session: AuthSession;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    session = TestBed.inject(AuthSession);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('carga la sesión desde /api/me una sola vez aunque la pidan varios a la vez', async () => {
    const first = session.ensureLoaded();
    const second = session.ensureLoaded();
    http.expectOne('/api/me').flush(fakeAccount('member'));

    expect(await first).toEqual(fakeAccount('member'));
    expect(await second).toEqual(fakeAccount('member'));
    expect(session.user()?.role).toBe('member');
    expect(session.isAdmin()).toBe(false);
    await session.ensureLoaded();
    http.expectNone('/api/me');
  });

  it('un 401 en /api/me significa "sin sesión", no un error', async () => {
    const loading = session.ensureLoaded();
    const { body, init } = problem(401, 'Falta la API key (X-Api-Key) o la sesión.');
    http.expectOne('/api/me').flush(body, init);

    expect(await loading).toBeNull();
    expect(session.account()).toBeNull();
  });

  it('un error de red no se recuerda: el siguiente intento vuelve a preguntar', async () => {
    const failing = session.ensureLoaded();
    http.expectOne('/api/me').error(new ProgressEvent('error'));
    await expect(failing).rejects.toBeTruthy();

    const retry = session.ensureLoaded();
    http.expectOne('/api/me').flush(fakeAccount());
    expect(await retry).toEqual(fakeAccount());
  });

  it('login envía las credenciales y guarda la respuesta', async () => {
    const login = session.login({ email: 'ana@tiendaaurora.com', password: 'una frase larga' });
    const request = http.expectOne('/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'ana@tiendaaurora.com', password: 'una frase larga' });
    request.flush(fakeAccount());

    await login;
    expect(session.isAdmin()).toBe(true);
    await session.ensureLoaded();
    http.expectNone('/api/me');
  });

  it('logout olvida la sesión aunque la API falle', async () => {
    const login = session.login({ email: 'a@b.co', password: 'x' });
    http.expectOne('/auth/login').flush(fakeAccount());
    await login;

    const logout = session.logout();
    http.expectOne('/auth/logout').error(new ProgressEvent('error'));
    await expect(logout).rejects.toBeTruthy();
    expect(session.account()).toBeNull();
  });

  it('changePassword llama a /api/me/password', async () => {
    const change = session.changePassword({ currentPassword: 'vieja', newPassword: 'una frase nueva y larga' });
    const request = http.expectOne('/api/me/password');
    expect(request.request.body).toEqual({ currentPassword: 'vieja', newPassword: 'una frase nueva y larga' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await change;
  });
});
