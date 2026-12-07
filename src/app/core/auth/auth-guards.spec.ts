import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { CurrentAccount } from '../api/account-types';
import { fakeAccount } from '../../testing/fakes';
import { requireAdmin, requireGuest, requireSession } from './auth-guards';
import { AuthSession } from './auth-session';

describe('guards de sesión', () => {
  let loaded: () => Promise<CurrentAccount | null>;

  beforeEach(() => {
    loaded = () => Promise.resolve(null);
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const session = TestBed.inject(AuthSession);
    vi.spyOn(session, 'ensureLoaded').mockImplementation(async () => {
      const me = await loaded();
      // Simula lo que hace AuthSession al cargar: deja el estado listo para isAdmin().
      (session as unknown as { current: { set(v: unknown): void } }).current.set(me);
      return me;
    });
  });

  const run = (guard: typeof requireSession, url = '/tareas') =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as Promise<boolean | UrlTree>;
  const serialize = (result: boolean | UrlTree) =>
    result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;

  it('requireSession sin sesión manda al login recordando la ruta', async () => {
    expect(serialize(await run(requireSession, '/tareas?x=1'))).toBe('/login?returnUrl=%2Ftareas%3Fx%3D1');
  });

  it('requireSession con sesión deja pasar', async () => {
    loaded = () => Promise.resolve(fakeAccount('member'));
    expect(await run(requireSession)).toBe(true);
  });

  it('requireSession con la API caída manda al login en vez de colgarse', async () => {
    loaded = () => Promise.reject(new Error('red'));
    expect(serialize(await run(requireSession))).toContain('/login');
  });

  it('requireAdmin devuelve a un member a Clientes', async () => {
    loaded = () => Promise.resolve(fakeAccount('member'));
    expect(serialize(await run(requireAdmin))).toBe('/clientes');
  });

  it('requireAdmin deja pasar a un admin', async () => {
    loaded = () => Promise.resolve(fakeAccount('admin'));
    expect(await run(requireAdmin)).toBe(true);
  });

  it('requireGuest saca del login a quien ya tiene sesión', async () => {
    loaded = () => Promise.resolve(fakeAccount());
    expect(serialize(await run(requireGuest))).toBe('/clientes');
    loaded = () => Promise.resolve(null);
    expect(await run(requireGuest)).toBe(true);
  });
});
