import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { fakeDetail, paged } from '../../../testing/customer-fakes';
import { problem, render } from '../../../testing/fakes';
import { CustomerDetailPage } from './customer-detail-page';

describe('CustomerDetailPage', () => {
  let fixture: ComponentFixture<CustomerDetailPage>;
  let http: HttpTestingController;
  let navigateByUrl: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerDetailPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(CustomerDetailPage);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  /** Abre la ficha y responde también la línea de tiempo y las tareas que pide al pintarse. */
  async function open(id = '7', detail = fakeDetail()) {
    fixture.componentRef.setInput('id', id);
    await render();
    http.expectOne(`/api/customers/${id}`).flush(detail);
    await render();
    http.expectOne((r) => r.url === `/api/customers/${id}/timeline`).flush(paged([]));
    http.expectOne((r) => r.url === '/api/tasks').flush(paged([]));
    await render();
  }

  it('muestra nombre, estado, etiquetas y gasto', async () => {
    await open();
    expect(el().querySelector('h1')?.textContent).toContain('Laura Gómez');
    expect(el().textContent).toContain('Activo');
    expect(el().textContent).toContain('vip');
    expect(el().textContent).toContain('$ 2.480.000');
    expect(el().textContent).toContain('utm_source');
  });

  it('un id que no es número no llama a la API y dice que no existe', async () => {
    fixture.componentRef.setInput('id', 'abc');
    await render();
    expect(el().textContent).toContain('Este cliente no existe');
  });

  it('un 404 (otro cliente, otra empresa o borrado) dice que no existe', async () => {
    fixture.componentRef.setInput('id', '99');
    await render();
    const { body, init } = problem(404, 'Cliente no encontrado.');
    http.expectOne('/api/customers/99').flush(body, init);
    await render();
    expect(el().textContent).toContain('Este cliente no existe');
  });

  it('bloquear cambia el estado con la ficha que devuelve la API', async () => {
    await open();
    button('Bloquear').click();
    await render();
    http.expectOne('/api/customers/7/block').flush(fakeDetail({ status: 'blocked', updatedAt: '2026-12-06T10:00:00Z' }));
    await render();
    // La línea de tiempo se recarga porque cambió updatedAt.
    http.expectOne((r) => r.url === '/api/customers/7/timeline').flush(paged([]));
    await render();

    expect(el().textContent).toContain('Bloqueado');
    expect(button('Desbloquear')).toBeTruthy();
  });

  it('eliminar pide confirmación antes de llamar a la API', async () => {
    await open();
    button('Eliminar').click();
    await render();
    http.expectNone('/api/customers/7');
    expect(el().querySelector('[role=alertdialog]')?.textContent).toContain('Laura Gómez');

    button('Sí, eliminar').click();
    await render();
    const req = http.expectOne('/api/customers/7');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await render();

    expect(navigateByUrl).toHaveBeenCalledWith('/clientes');
  });

  it('el contenido del cliente se muestra como texto, nunca como HTML', async () => {
    await open('7', fakeDetail({ firstName: '<img src=x onerror=alert(1)>', lastName: null }));
    expect(el().querySelector('h1')?.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(el().querySelector('h1 img')).toBeNull();
  });

  it('muestra el aviso cuando el alta no pudo guardar el consentimiento', async () => {
    fixture.componentRef.setInput('aviso', 'consentimiento');
    await open();
    expect(el().textContent).toContain('no pudimos guardar su consentimiento');
  });
});
