import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { fakeSummary, paged } from '../../testing/customer-fakes';
import { problem, render } from '../../testing/fakes';
import { CustomersListPage } from './customers-list-page';

describe('CustomersListPage', () => {
  let fixture: ComponentFixture<CustomersListPage>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomersListPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(CustomersListPage);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const customersRequest = () => http.expectOne((r) => r.url === '/api/customers');

  /** Responde los paneles laterales y las etiquetas, que no son lo que se prueba aquí. */
  function flushSidePanels() {
    http.expectOne((r) => r.url === '/api/tasks').flush(paged([]));
    http.expectOne((r) => r.url === '/api/orders').flush(paged([]));
    http.expectOne('/api/tags').flush([]);
  }

  async function load(inputs: Record<string, string> = {}): Promise<TestRequest> {
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await render();
    flushSidePanels();
    return customersRequest();
  }

  it('pinta una tarjeta por cliente con su gasto y su número de órdenes', async () => {
    (await load()).flush(paged([fakeSummary(), fakeSummary({ id: 8, firstName: null, lastName: null, email: 'sin@nombre.com', ordersCount: 0, totalSpent: 0, lastOrderAt: null })], 1, 12, 2));
    await render();

    const cards = el().querySelectorAll('a[href^="/clientes/"]:not([href="/clientes/nuevo"])');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Laura Gómez');
    expect(cards[0].textContent).toContain('$ 2.480.000');
    expect(cards[0].textContent).toContain('3 órdenes');
    expect(cards[1].textContent).toContain('sin@nombre.com');
    expect(cards[1].textContent).toContain('Sin órdenes');
    expect(el().textContent).toContain('Página 1 de 1 · 2 clientes');
  });

  it('manda a la API los filtros de la URL ya validados', async () => {
    const req = await load({ text: 'ana', status: 'blocked', minSpent: '-1', page: '2' });
    expect(req.request.params.toString()).toBe('text=ana&status=blocked&page=2&pageSize=12');
    req.flush(paged([], 2, 12, 0));
  });

  it('cambiar el estado navega con el filtro y vuelve a la página 1', async () => {
    (await load({ page: '3' })).flush(paged([], 3, 12, 0));
    await render();

    const blocked = [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Bloqueados')!;
    blocked.click();

    expect(navigate).toHaveBeenCalledWith([], { queryParams: { status: 'blocked', page: null }, queryParamsHandling: 'merge', replaceUrl: false });
  });

  it('distingue "no hay clientes" de "ningún cliente coincide"', async () => {
    (await load()).flush(paged([], 1, 12, 0));
    await render();
    expect(el().textContent).toContain('Todavía no hay clientes');

    fixture.componentRef.setInput('text', 'zzz');
    await render();
    customersRequest().flush(paged([], 1, 12, 0));
    await render();
    expect(el().textContent).toContain('Ningún cliente coincide');
  });

  it('muestra el error de la API con la opción de reintentar', async () => {
    const { body, init } = problem(500, 'Error interno');
    (await load()).flush(body, init);
    await render();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('Error interno');
    expect(el().textContent).toContain('Reintentar');
  });

  it('si las etiquetas no cargan, "Más filtros" se abre igual', async () => {
    fixture.componentRef.setInput('tag', 'vip');
    await render();
    http.expectOne((r) => r.url === '/api/tasks').flush(paged([]));
    http.expectOne((r) => r.url === '/api/orders').flush(paged([]));
    const { body, init } = problem(500, 'Error interno');
    http.expectOne('/api/tags').flush(body, init);
    customersRequest().flush(paged([], 1, 12, 0));
    await render();

    const select = el().querySelector('#mas-filtros select')!;
    expect(select.querySelectorAll('option').length).toBe(1);
  });
});
