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

  it('manda los filtros nuevos: campos sueltos, consentimiento, gasto y rango de última compra', async () => {
    const req = await load({
      lastName: 'gómez',
      phone: '300 123',
      consent: 'yes',
      minSpent: '100',
      maxSpent: '500',
      dateField: 'lastOrder',
      range: 'custom',
      to: '2026-09-01',
    });
    const params = req.request.params;
    expect(params.get('lastName')).toBe('gómez');
    expect(params.get('phone')).toBe('300 123');
    expect(params.get('marketingConsent')).toBe('true');
    expect(params.get('minSpent')).toBe('100');
    expect(params.get('maxSpent')).toBe('500');
    expect(params.get('lastOrderTo')).toMatch(/^2026-09-02T00:00:00[+-]\d{2}:\d{2}$/);
    expect(params.has('lastOrderFrom')).toBe(false);
    expect(params.has('createdTo')).toBe(false);
    req.flush(paged([], 1, 12, 0));
  });

  it('el buscador con solo dígitos busca por id', async () => {
    const req = await load({ text: '42' });
    expect(req.request.params.toString()).toBe('q=42&page=1&pageSize=12');
    req.flush(paged([], 1, 12, 0));
  });

  it('el panel aplica todos sus filtros y "Quitar filtros" los borra', async () => {
    (await load({ firstName: 'ana' })).flush(paged([], 1, 12, 0));
    await render();

    const form = el().querySelector<HTMLFormElement>('#mas-filtros')!;
    const field = (label: string) =>
      [...form.querySelectorAll('label')].find((l) => l.textContent?.trim().startsWith(label))!.querySelector<HTMLInputElement | HTMLSelectElement>('input, select')!;
    field('Gasto máximo').value = '300000';
    field('Marketing').value = 'no';
    form.dispatchEvent(new Event('submit'));

    const last = navigate.mock.calls.at(-1)![1] as { queryParams: Record<string, unknown> };
    expect(last.queryParams).toEqual(
      expect.objectContaining({ firstName: 'ana', maxSpent: '300000', consent: 'no', minSpent: null, tag: null, page: null }),
    );

    [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Quitar filtros')!.click();
    const cleared = navigate.mock.calls.at(-1)![1] as { queryParams: Record<string, unknown> };
    expect(Object.values(cleared.queryParams).every((v) => v === null)).toBe(true);
  });

  it('cambiar la fecha a filtrar y el rango navega y limpia los días del personalizado', async () => {
    (await load()).flush(paged([], 1, 12, 0));
    await render();

    const pick = (label: string, value: string) => {
      const select = el().querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      return (navigate.mock.calls.at(-1)![1] as { queryParams: Record<string, unknown> }).queryParams;
    };
    expect(pick('Fecha a filtrar', 'lastOrder')).toEqual({ dateField: 'lastOrder', page: null });
    expect(pick('Fecha a filtrar', 'created')).toEqual({ dateField: null, page: null });
    expect(pick('Rango de fechas', '30d')).toEqual({ range: '30d', from: null, to: null, page: null });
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
