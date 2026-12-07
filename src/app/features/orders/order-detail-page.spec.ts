import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Order } from '../../core/api/order-types';
import { fakeDetail } from '../../testing/customer-fakes';
import { problem, render } from '../../testing/fakes';
import { OrderDetailPage } from './order-detail-page';

const fakeOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 1,
  customerId: 7,
  externalId: 'TA-1042',
  status: 'paid',
  currency: 'COP',
  subtotal: 400000,
  tax: 76000,
  shippingCost: 12000,
  discountTotal: 68000,
  total: 420000,
  paymentReference: 'pay_8f2k1',
  placedAt: '2026-12-01T15:00:00Z',
  items: [{ sku: 'CAM-AZ-M', productName: 'Camiseta azul M', unitPrice: 200000, quantity: 2, lineTotal: 400000 }],
  ...overrides,
});

describe('OrderDetailPage', () => {
  let fixture: ComponentFixture<OrderDetailPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderDetailPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrderDetailPage);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const buttons = () => [...el().querySelectorAll('[aria-label="Cambiar estado"] button')].map((b) => b.textContent?.trim());
  const button = (text: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  async function open(order = fakeOrder()) {
    fixture.componentRef.setInput('id', String(order.id));
    await render();
    http.expectOne(`/api/orders/${order.id}`).flush(order);
    await render();
    http.expectOne('/api/customers/7').flush(fakeDetail());
    await render();
  }

  it('muestra productos, totales y cliente', async () => {
    await open();
    expect(el().textContent).toContain('Camiseta azul M');
    expect(el().textContent).toContain('−$ 68.000');
    expect(el().textContent).toContain('pay_8f2k1');
    expect(el().textContent).toContain('Laura Gómez');
  });

  it('solo ofrece las transiciones que la API permite', async () => {
    await open();
    expect(buttons()).toEqual(['Marcar enviada', 'Cancelar orden', 'Reembolsar']);
  });

  it('un estado final no ofrece cambios y lo explica', async () => {
    await open(fakeOrder({ status: 'refunded' }));
    expect(buttons()).toEqual([]);
    expect(el().textContent).toContain('es un estado final');
  });

  it('un cambio normal se aplica directo con la orden que devuelve la API', async () => {
    await open();
    button('Marcar enviada').click();
    await render();
    const req = http.expectOne('/api/orders/1/status');
    expect(req.request.body).toEqual({ status: 'shipped' });
    req.flush(fakeOrder({ status: 'shipped' }));
    await render();

    expect(buttons()).toEqual(['Marcar entregada', 'Reembolsar']);
  });

  it('cancelar pide confirmación antes de llamar a la API', async () => {
    await open();
    button('Cancelar orden').click();
    await render();
    http.expectNone('/api/orders/1/status');
    expect(el().querySelector('[role=alertdialog]')?.textContent).toContain('No se puede deshacer');

    button('Sí, cancelar orden').click();
    await render();
    http.expectOne('/api/orders/1/status').flush(fakeOrder({ status: 'cancelled' }));
    await render();
    expect(el().textContent).toContain('Cancelada');
  });

  it('muestra el error de la API si la transición ya no vale', async () => {
    await open();
    button('Marcar enviada').click();
    await render();
    const { body, init } = problem(400, 'No se puede pasar de cancelled a shipped.');
    http.expectOne('/api/orders/1/status').flush(body, init);
    await render();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('No se puede pasar de cancelled a shipped.');
  });

  it('un 404 dice que la orden no existe', async () => {
    fixture.componentRef.setInput('id', '99');
    await render();
    const { body, init } = problem(404, 'Orden no encontrada.');
    http.expectOne('/api/orders/99').flush(body, init);
    await render();
    expect(el().textContent).toContain('Esta orden no existe');
  });
});
