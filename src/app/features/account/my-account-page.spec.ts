import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthSession } from '../../core/auth/auth-session';
import { fakeAccount, problem, settle } from '../../testing/fakes';
import { MyAccountPage } from './my-account-page';

describe('MyAccountPage', () => {
  let fixture: ComponentFixture<MyAccountPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyAccountPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const loading = TestBed.inject(AuthSession).ensureLoaded();
    http.expectOne('/api/me').flush(fakeAccount('member', 'laura@tiendaaurora.com'));
    await loading;
    fixture = TestBed.createComponent(MyAccountPage);
    await settle(fixture);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  async function fill(current: string, next: string, again: string) {
    const [a, b, c] = Array.from(el().querySelectorAll<HTMLInputElement>('input[type=password]'));
    for (const [input, value] of [[a, current], [b, next], [c, again]] as const) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
  }

  it('muestra el usuario, su rol y la empresa', () => {
    expect(el().textContent).toContain('laura@tiendaaurora.com');
    expect(el().textContent).toContain('Miembro de');
    expect(el().textContent).toContain('Tienda Aurora');
  });

  it('cambia la contraseña y avisa que cerró las otras sesiones', async () => {
    await fill('la contraseña vieja', 'una frase nueva y larga', 'una frase nueva y larga');
    const request = http.expectOne('/api/me/password');
    expect(request.request.body).toEqual({ currentPassword: 'la contraseña vieja', newPassword: 'una frase nueva y larga' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await settle(fixture);

    expect(el().querySelector('[role=status]')?.textContent).toContain('Cerramos tus otras sesiones');
  });

  it('no envía si las contraseñas no coinciden o son cortas', async () => {
    await fill('vieja', 'una frase nueva y larga', 'otra distinta');
    expect(el().querySelector('[role=alert]')?.textContent).toContain('no coinciden');
    await fill('vieja', 'corta', 'corta');
    expect(el().querySelector('[role=alert]')?.textContent).toContain('entre 12 y 128');
    http.expectNone('/api/me/password');
  });

  it('muestra el error de la API si la contraseña actual no es correcta', async () => {
    await fill('equivocada', 'una frase nueva y larga', 'una frase nueva y larga');
    const { body, init } = problem(400, 'La contraseña actual no es correcta.');
    http.expectOne('/api/me/password').flush(body, init);
    await settle(fixture);

    expect(el().querySelector('[role=alert]')?.textContent).toContain('La contraseña actual no es correcta.');
  });

  it('cerrar sesión llama a la API y lleva al login', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const button = Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.includes('Cerrar sesión'))!;
    button.click();
    http.expectOne('/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith('/login');
    expect(TestBed.inject(AuthSession).account()).toBeNull();
  });
});
