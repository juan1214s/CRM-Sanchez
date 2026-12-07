import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { fakeAccount, problem, settle } from '../../testing/fakes';
import { AcceptInvitationPage } from './accept-invitation-page';

describe('AcceptInvitationPage', () => {
  let fixture: ComponentFixture<AcceptInvitationPage>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  const token = 'inv_Zk3pQ9wX2mB7tL0vR4yH8cN1sD6eA5uJ';

  async function open(hash: string) {
    window.history.replaceState(null, '', `/invitacion${hash}`);
    await TestBed.configureTestingModule({
      imports: [AcceptInvitationPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(AcceptInvitationPage);
    await settle(fixture);
  }

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const submitButton = () => el().querySelector<HTMLButtonElement>('button[type=submit]')!;
  async function type(password: string) {
    const input = el().querySelector<HTMLInputElement>('input[type=password]')!;
    input.value = password;
    input.dispatchEvent(new Event('input'));
    await settle(fixture);
  }

  it('borra el token de la barra de direcciones al abrir la página', async () => {
    await open(`#${token}`);
    expect(window.location.hash).toBe('');
  });

  it('no deja enviar hasta tener 12 caracteres y lo explica', async () => {
    await open(`#${token}`);
    await type('mi gato');
    expect(submitButton().disabled).toBe(true);
    expect(el().textContent).toContain('llevas 7');

    await type('mi gato se llama Tomás');
    expect(submitButton().disabled).toBe(false);
  });

  it('envía el token y la contraseña, y entra al CRM', async () => {
    await open(`#${token}`);
    await type('una frase larga y fácil');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));

    const request = http.expectOne('/auth/accept-invitation');
    expect(request.request.body).toEqual({ token, password: 'una frase larga y fácil' });
    request.flush(fakeAccount('member'));
    await settle(fixture);
    expect(navigate).toHaveBeenCalledWith('/clientes');
  });

  it('muestra el error de la API (token vencido o usado)', async () => {
    await open(`#${token}`);
    await type('una frase larga y fácil');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    const { body, init } = problem(400, 'La invitación no es válida o ya venció.');
    http.expectOne('/auth/accept-invitation').flush(body, init);
    await settle(fixture);

    expect(el().querySelector('[role=alert]')?.textContent).toContain('La invitación no es válida o ya venció.');
  });

  it('sin token muestra cómo pedir otro enlace y no tiene formulario', async () => {
    await open('');
    expect(el().querySelector('h1')?.textContent).toContain('Enlace incompleto');
    expect(el().querySelector('form')).toBeNull();
  });
});
