import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeamMember } from '../../core/api/admin-types';
import { AuthSession } from '../../core/auth/auth-session';
import { fakeAccount, problem, render } from '../../testing/fakes';
import { TeamPage } from './team-page';

const member = (id: number, overrides: Partial<TeamMember> = {}): TeamMember => ({
  id,
  email: `persona${id}@tiendaaurora.com`,
  role: 'member',
  active: true,
  invitationPending: false,
  lastLoginAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  ...overrides,
});

describe('TeamPage', () => {
  let fixture: ComponentFixture<TeamPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const loaded = TestBed.inject(AuthSession).ensureLoaded();
    http.expectOne('/api/me').flush(fakeAccount('admin'));
    await loaded;

    fixture = TestBed.createComponent(TeamPage);
    await render();
    http.expectOne('/api/users').flush([member(3, { role: 'admin', email: 'ana@tiendaaurora.com' }), member(4), member(5, { invitationPending: true })]);
    await render();
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const row = (email: string) => [...el().querySelectorAll('tbody tr')].find((r) => r.textContent?.includes(email))!;
  const button = (scope: Element, text: string) => [...scope.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  function type(selector: string, value: string) {
    const input = el().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('no deja cambiarse el rol ni desactivarse a uno mismo', () => {
    const mine = row('ana@tiendaaurora.com');
    expect(mine.textContent).toContain('(tú)');
    expect(mine.querySelector('select')).toBeNull();
    expect(mine.querySelector('button')).toBeNull();
  });

  it('invitar muestra el enlace con el token en el fragmento', async () => {
    type('input[formControlName=email]', ' luis@tiendaaurora.com ');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await render();

    const req = http.expectOne('/api/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'luis@tiendaaurora.com', role: 'member' });
    req.flush({ userId: 6, email: 'luis@tiendaaurora.com', token: 'inv_abc123', expiresAt: '2026-12-09T15:00:00Z' });
    await render();
    http.expectOne('/api/users').flush([]);
    await render();

    const secret = el().querySelector<HTMLInputElement>('app-one-time-secret input')!;
    expect(secret.value).toBe(`${window.location.origin}/invitacion#inv_abc123`);
  });

  it('a un invitado pendiente le da un enlace nuevo sin pedir confirmación', async () => {
    button(row('persona5@'), 'Nuevo enlace').click();
    await render();
    http.expectOne('/api/users/5/invitation').flush({ userId: 5, email: 'persona5@tiendaaurora.com', token: 'inv_nuevo', expiresAt: '2026-12-09T15:00:00Z' });
    await render();
    http.expectOne('/api/users').flush([]);
    await render();
    expect(el().querySelector('app-one-time-secret')).toBeTruthy();
  });

  it('restablecer el acceso de alguien activo pide confirmación antes', async () => {
    button(row('persona4@'), 'Restablecer acceso').click();
    await render();
    http.expectNone('/api/users/4/invitation');
    expect(el().querySelector('[role=alertdialog]')?.textContent).toContain('deja de servir ahora mismo');

    button(el(), 'Sí, restablecer').click();
    await render();
    http.expectOne('/api/users/4/invitation').flush({ userId: 4, email: 'persona4@tiendaaurora.com', token: 'inv_x', expiresAt: '2026-12-09T15:00:00Z' });
    await render();
    http.expectOne('/api/users').flush([]);
  });

  it('desactivar reemplaza la fila con la respuesta de la API', async () => {
    button(row('persona4@'), 'Desactivar').click();
    await render();
    const req = http.expectOne('/api/users/4');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: false });
    req.flush(member(4, { active: false }));
    await render();

    expect(row('persona4@').textContent).toContain('Desactivado');
    expect(button(row('persona4@'), 'Reactivar')).toBeTruthy();
  });

  it('el 409 por quedarse sin admins se muestra y la lista se vuelve a pedir', async () => {
    const select = row('persona4@').querySelector('select')!;
    select.value = 'admin';
    select.dispatchEvent(new Event('change'));
    await render();
    const { body, init } = problem(409, 'La empresa debe tener al menos un admin activo.');
    http.expectOne('/api/users/4').flush(body, init);
    await render();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('al menos un admin');
    http.expectOne('/api/users').flush([]);
  });
});
