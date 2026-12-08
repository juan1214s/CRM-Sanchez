import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { OrderSummary } from '../../core/api/order-types';
import { paged } from '../../testing/customer-fakes';
import { render } from '../../testing/fakes';
import { OrdersPage } from './orders-page';

const order = (id: number, overrides: Partial<OrderSummary> = {}): OrderSummary => ({
  id,
  customerId: 7,
  externalId: `TA-${1000 + id}`,
  status: 'paid',
  currency: 'COP',
  total: 420000,
  placedAt: '2026-12-01T15:00:00Z',
  updatedAt: '2026-12-02T16:00:00Z',
  customerEmail: 'laura@correo.com',
  customerName: 'Laura Gómez',
  customerDeleted: false,
  ...overrides,
});

describe('OrdersPage', () => {
  let fixture: ComponentFixture<OrdersPage>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(OrdersPage);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const lastQueryParams = () => (navigate.mock.calls.at(-1)![1] as { queryParams: Record<string, unknown> }).queryParams;

  async function load(items: OrderSummary[] = []): Promise<void> {
    await render();
    http.expectOne((r) => r.url === '/api/orders').flush(paged(items, 1, 20, items.length));
    await render();
  }

  it('lista las órdenes con cliente, fechas, estado y total sin pedir cada cliente', async () => {
    await load([order(1), order(2, { status: 'shipped', customerName: null, customerEmail: 'sin@nombre.com' })]);

    const rows = el().querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('TA-1001');
    expect(rows[0].textContent).toContain('Laura Gómez');
    expect(rows[0].textContent).toContain('laura@correo.com');
    expect(rows[0].textContent).toContain('Pagada');
    expect(rows[0].textContent).toContain('$ 420.000');
    expect(rows[0].querySelector('a[href="/clientes/7"]')).not.toBeNull();
    // Sin nombre, el email ocupa su lugar.
    expect(rows[1].textContent).toContain('sin@nombre.com');
    expect(rows[1].textContent).toContain('Enviada');
    // http.verify() en afterEach confirma que no hubo peticiones a /api/customers.
  });

  it('un cliente borrado se muestra sin enlace y marcado', async () => {
    await load([order(1, { customerDeleted: true })]);

    const cell = el().querySelectorAll('tbody td')[1];
    expect(cell.textContent).toContain('Laura Gómez');
    expect(cell.textContent).toContain('(eliminado)');
    expect(cell.querySelector('a')).toBeNull();
  });

  it('manda a la API solo los filtros válidos de la URL', async () => {
    fixture.componentRef.setInput('status', 'paid,perdida,shipped');
    fixture.componentRef.setInput('q', ' gómez ');
    fixture.componentRef.setInput('phone', 'sin dígitos');
    fixture.componentRef.setInput('externalId', 'SHOP-1');
    fixture.componentRef.setInput('page', '3');
    await render();

    const req = http.expectOne((r) => r.url === '/api/orders');
    expect(req.request.params.toString()).toBe('q=g%C3%B3mez&status=paid,shipped&externalId=SHOP-1&page=3&pageSize=20');
    req.flush(paged([], 3, 20, 0));
  });

  it('el rango de fechas va con zona y en el campo elegido', async () => {
    fixture.componentRef.setInput('range', 'custom');
    fixture.componentRef.setInput('from', '2026-11-01');
    fixture.componentRef.setInput('to', '2026-11-30');
    fixture.componentRef.setInput('dateField', 'updated');
    await render();

    const params = http.expectOne((r) => r.url === '/api/orders').request.params;
    expect(params.get('updatedFrom')).toMatch(/^2026-11-01T00:00:00[+-]\d{2}:\d{2}$/);
    expect(params.get('updatedTo')).toMatch(/^2026-12-01T00:00:00[+-]\d{2}:\d{2}$/);
    expect(params.has('placedFrom')).toBe(false);
  });

  it('los estados se suman y se quitan; "Todas" los limpia; siempre vuelve a la página 1', async () => {
    fixture.componentRef.setInput('status', 'paid');
    await load();

    button('Reembolsada').click();
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { status: 'paid,refunded', page: null },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
    button('Pagada').click();
    expect(lastQueryParams()).toEqual({ status: null, page: null });
    button('Todas').click();
    expect(lastQueryParams()).toEqual({ status: null, page: null });
  });

  it('salir del rango personalizado borra sus días de la URL', async () => {
    await load();

    const range = el().querySelector<HTMLSelectElement>('select[aria-label="Rango de fechas"]')!;
    range.value = '7d';
    range.dispatchEvent(new Event('change'));

    expect(lastQueryParams()).toEqual({ range: '7d', from: null, to: null, page: null });
  });

  it('el panel "Más filtros" aplica y quita los filtros de orden y cliente', async () => {
    fixture.componentRef.setInput('lastName', 'gómez');
    await load();

    // Abierto de entrada porque la URL ya trae uno de sus filtros, y lo cuenta en el botón.
    expect(button('Más filtros 1')).toBeDefined();
    const form = el().querySelector<HTMLFormElement>('#mas-filtros')!;
    form.querySelector<HTMLInputElement>('input[placeholder="SHOP-10045"]')!.value = '  SHOP-7 ';
    form.dispatchEvent(new Event('submit'));
    expect(lastQueryParams()).toEqual({
      externalId: 'SHOP-7',
      paymentReference: null,
      firstName: null,
      lastName: 'gómez',
      email: null,
      phone: null,
      page: null,
    });

    button('Quitar filtros').click();
    expect(Object.values(lastQueryParams()).every((v) => v === null)).toBe(true);
  });

  it('con filtros y sin resultados lo dice', async () => {
    fixture.componentRef.setInput('q', 'nadie');
    await load();

    expect(el().querySelector('tbody')!.textContent).toContain('Ninguna orden coincide con los filtros.');
  });
});
