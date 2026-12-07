import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { problem } from '../../testing/fakes';
import { AuthSession } from './auth-session';
import { sessionExpiredInterceptor } from './session-expired-interceptor';

describe('sessionExpiredInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let forget: ReturnType<typeof vi.spyOn>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sessionExpiredInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    forget = vi.spyOn(TestBed.inject(AuthSession), 'forget');
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  async function fail(url: string, status: number) {
    const call = firstValueFrom(http.get(url));
    const { body, init } = problem(status, 'error');
    backend.expectOne(url).flush(body, init);
    await expect(call).rejects.toBeTruthy();
  }

  it('un 401 en /api olvida la sesión y lleva al login', async () => {
    await fail('/api/customers', 401);
    expect(forget).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], expect.objectContaining({ queryParams: expect.objectContaining({ expirada: 1 }) }));
  });

  it('ignora el 401 de /api/me (es "sin sesión") y el de /auth/login (credenciales)', async () => {
    await fail('/api/me', 401);
    await fail('/auth/login', 401);
    expect(forget).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('no toca otros errores', async () => {
    await fail('/api/customers', 403);
    await fail('/api/customers', 500);
    expect(forget).not.toHaveBeenCalled();
  });
});
