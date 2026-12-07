import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { fakeDetail } from '../../testing/customer-fakes';
import { problem, settle } from '../../testing/fakes';
import { NewCustomerPage } from './new-customer-page';

describe('NewCustomerPage', () => {
  let fixture: ComponentFixture<NewCustomerPage>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewCustomerPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(NewCustomerPage);
    await settle(fixture);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;

  function type(selector: string, value: string) {
    const input = el().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit() {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
  }

  it('sin email no llama a la API y lo explica', async () => {
    await submit();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('El email es obligatorio');
  });

  it('crea con los campos recortados y el tracking, y abre la ficha', async () => {
    type('input[formControlName=email]', '  laura@correo.com ');
    type('input[formControlName=firstName]', ' Laura ');
    type('input[aria-label="Clave 1"]', 'utm_source');
    type('input[aria-label="Valor 1"]', 'instagram');
    await submit();

    const req = http.expectOne('/api/customers');
    expect(req.request.body).toEqual({
      email: 'laura@correo.com',
      firstName: 'Laura',
      lastName: null,
      phone: null,
      tracking: { utm_source: 'instagram' },
    });
    req.flush(fakeDetail());
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith(['/clientes', 7], { queryParams: {} });
  });

  it('con consentimiento lo guarda después del alta', async () => {
    type('input[formControlName=email]', 'laura@correo.com');
    el().querySelector<HTMLInputElement>('input[formControlName=marketingConsent]')!.click();
    await submit();

    http.expectOne('/api/customers').flush(fakeDetail());
    await settle(fixture);
    const consent = http.expectOne('/api/customers/7/consent');
    expect(consent.request.body).toEqual({ marketingConsent: true });
    consent.flush(fakeDetail({ marketingConsent: true }));
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith(['/clientes', 7], { queryParams: {} });
  });

  it('si el consentimiento falla, igual abre la ficha con un aviso', async () => {
    type('input[formControlName=email]', 'laura@correo.com');
    el().querySelector<HTMLInputElement>('input[formControlName=marketingConsent]')!.click();
    await submit();

    http.expectOne('/api/customers').flush(fakeDetail());
    await settle(fixture);
    const { body, init } = problem(500, 'Error interno');
    http.expectOne('/api/customers/7/consent').flush(body, init);
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith(['/clientes', 7], { queryParams: { aviso: 'consentimiento' } });
  });

  it('muestra el 409 de la API cuando el email ya existe', async () => {
    type('input[formControlName=email]', 'laura@correo.com');
    await submit();
    const { body, init } = problem(409, 'Ya existe un cliente con ese email.');
    http.expectOne('/api/customers').flush(body, init);
    await settle(fixture);

    expect(el().querySelector('[role=alert]')?.textContent).toContain('Ya existe un cliente con ese email.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('no deja enviar pares de tracking a medias', async () => {
    type('input[formControlName=email]', 'laura@correo.com');
    type('input[aria-label="Clave 1"]', 'utm_source');
    await submit();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('clave y valor');
  });
});
