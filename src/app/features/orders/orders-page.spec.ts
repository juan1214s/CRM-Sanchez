import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { OrderSummary } from '../../core/api/order-types';
import { fakeDetail, paged } from '../../testing/customer-fakes';
import { render } from '../../testing/fakes';
import { OrdersPage, toOrderStatus } from './orders-page';

const order = (id: number, overrides: Partial<OrderSummary> = {}): OrderSummary => ({
  id,
  customerId: 7,
  externalId: `TA-${1000 + id}`,
  status: 'paid',
  currency: 'COP',
  total: 420000,
  placedAt: '2026-12-01T15:00:00Z',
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

  it('lista las órdenes con cliente, estado y total', async () => {
    await render();
    http.expectOne((r) => r.url === '/api/orders').flush(paged([order(1), order(2, { status: 'shipped' })], 1, 20, 2));
    await render();
    http.expectOne('/api/customers/7').flush(fakeDetail());
    await render();

    const rows = el().querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('TA-1001');
    expect(rows[0].textContent).toContain('Laura Gómez');
    expect(rows[0].textContent).toContain('Pagada');
    expect(rows[0].textContent).toContain('$ 420.000');
    expect(rows[1].textContent).toContain('Enviada');
    // Un solo pedido de nombre para dos órdenes del mismo cliente.
  });

  it('manda el estado de la URL solo si es válido', async () => {
    fixture.componentRef.setInput('status', 'perdida');
    fixture.componentRef.setInput('page', '3');
    await render();
    const req = http.expectOne((r) => r.url === '/api/orders');
    expect(req.request.params.toString()).toBe('page=3&pageSize=20');
    req.flush(paged([], 3, 20, 0));
  });

  it('elegir un estado navega y vuelve a la página 1', async () => {
    await render();
    http.expectOne((r) => r.url === '/api/orders').flush(paged([]));
    await render();

    [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Reembolsada')!.click();
    expect(navigate).toHaveBeenCalledWith([], { queryParams: { status: 'refunded', page: null } });
  });

  it('toOrderStatus solo acepta los seis estados', () => {
    expect(toOrderStatus('delivered')).toBe('delivered');
    expect(toOrderStatus('DELIVERED')).toBeUndefined();
    expect(toOrderStatus(undefined)).toBeUndefined();
  });
});
