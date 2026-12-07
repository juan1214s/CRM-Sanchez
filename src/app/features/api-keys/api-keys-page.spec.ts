import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApiKey } from '../../core/api/admin-types';
import { render } from '../../testing/fakes';
import { ApiKeysPage } from './api-keys-page';

const key = (id: number, overrides: Partial<ApiKey> = {}): ApiKey => ({
  id,
  name: `Key ${id}`,
  prefix: `crm_pref${id}`,
  readOnly: false,
  revoked: false,
  lastUsedAt: null,
  createdByUserId: 3,
  createdAt: '2026-12-01T00:00:00Z',
  ...overrides,
});

describe('ApiKeysPage', () => {
  let fixture: ComponentFixture<ApiKeysPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApiKeysPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ApiKeysPage);
    await render();
    http.expectOne('/api/api-keys').flush([key(1), key(2, { revoked: true, readOnly: true })]);
    await render();
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  it('lista solo prefijos y marca las revocadas sin botón', () => {
    const rows = el().querySelectorAll('tbody tr');
    expect(rows[0].textContent).toContain('crm_pref1…');
    expect(rows[1].textContent).toContain('Revocada');
    expect(rows[1].textContent).toContain('Solo lectura');
    expect(rows[1].querySelector('button')).toBeNull();
  });

  it('crear muestra la key una vez y al cerrarla desaparece', async () => {
    const name = el().querySelector<HTMLInputElement>('input[formControlName=name]')!;
    name.value = 'Reportes';
    name.dispatchEvent(new Event('input'));
    el().querySelector<HTMLInputElement>('input[formControlName=readOnly]')!.click();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await render();

    const req = http.expectOne('/api/api-keys');
    expect(req.request.body).toEqual({ name: 'Reportes', readOnly: true });
    req.flush({ id: 3, name: 'Reportes', prefix: 'crm_pref3', readOnly: true, apiKey: 'crm_pref3_secreto', createdAt: '2026-12-06T00:00:00Z' });
    await render();
    http.expectOne('/api/api-keys').flush([key(3)]);
    await render();

    expect(el().querySelector<HTMLInputElement>('app-one-time-secret input')!.value).toBe('crm_pref3_secreto');
    button('Ya lo guardé').click();
    await render();
    expect(el().textContent).not.toContain('crm_pref3_secreto');
    expect(el().querySelector('app-one-time-secret')).toBeNull();
  });

  it('sin nombre no llama a la API', async () => {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await render();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Ponle un nombre');
  });

  it('revocar pide confirmación y después recarga la lista', async () => {
    button('Revocar').click();
    await render();
    http.expectNone('/api/api-keys/1');
    expect(el().querySelector('[role=alertdialog]')?.textContent).toContain('No se puede deshacer');

    button('Sí, revocar').click();
    await render();
    const req = http.expectOne('/api/api-keys/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await render();
    http.expectOne('/api/api-keys').flush([key(1, { revoked: true })]);
  });
});
