import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { fakeAccount, problem, settle } from '../../testing/fakes';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    await settle(fixture);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const input = (type: string) => el().querySelector<HTMLInputElement>(`input[type=${type}]`)!;

  async function fillAndSubmit(email: string, password: string) {
    input('email').value = email;
    input('email').dispatchEvent(new Event('input'));
    input('password').value = password;
    input('password').dispatchEvent(new Event('input'));
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
  }

  it('entra y vuelve a la ruta pedida', async () => {
    fixture.componentRef.setInput('returnUrl', '/tareas');
    await fillAndSubmit('ana@tiendaaurora.com', 'una frase larga');
    http.expectOne('/auth/login').flush(fakeAccount());
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith('/tareas');
  });

  it('no sigue un returnUrl hacia otro sitio', async () => {
    fixture.componentRef.setInput('returnUrl', 'https://sitio-falso.com');
    await fillAndSubmit('ana@tiendaaurora.com', 'una frase larga');
    http.expectOne('/auth/login').flush(fakeAccount());
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith('/clientes');
  });

  it('con credenciales malas muestra un mensaje genérico y borra la contraseña', async () => {
    await fillAndSubmit('ana@tiendaaurora.com', 'equivocada');
    const { body, init } = problem(401, 'Email o contraseña incorrectos.');
    http.expectOne('/auth/login').flush(body, init);
    await settle(fixture);

    expect(el().querySelector('[role=alert]')?.textContent).toContain('Email o contraseña incorrectos.');
    expect(input('password').value).toBe('');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('no llama a la API con el formulario vacío', async () => {
    await fillAndSubmit('', '');
    http.expectNone('/auth/login');
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Escribe tu email');
  });

  it('avisa cuando llega porque la sesión terminó', async () => {
    fixture.componentRef.setInput('expirada', '1');
    await settle(fixture);
    expect(el().querySelector('[role=status]')?.textContent).toContain('Tu sesión terminó');
  });
});
