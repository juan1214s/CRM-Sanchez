import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WebhookDelivery } from '../../core/api/webhook-types';
import { problem, render } from '../../testing/fakes';
import { WebhooksPage } from './webhooks-page';

const delivery = (id: number, overrides: Partial<WebhookDelivery> = {}): WebhookDelivery => ({
  id,
  eventId: 10,
  eventType: 'order.created',
  subscriptionId: 1,
  status: 'delivered',
  attempt: 1,
  responseCode: 200,
  responseBody: 'ok',
  attemptedAt: '2026-12-06T10:00:00Z',
  nextRetryAt: null,
  createdAt: '2026-12-06T10:00:00Z',
  ...overrides,
});

describe('WebhooksPage', () => {
  let fixture: ComponentFixture<WebhooksPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WebhooksPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(WebhooksPage);
    await render();
    http.expectOne('/api/webhooks/subscriptions').flush([
      { id: 1, url: 'https://tienda.com/hooks', eventTypes: ['order.created'], active: true, createdAt: '2026-12-01T00:00:00Z' },
    ]);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const deliveriesRequest = () => http.expectOne((r) => r.url === '/api/webhooks/deliveries');

  async function openForm() {
    button('Nueva suscripción').click();
    await render();
  }

  function typeUrl(value: string) {
    const input = el().querySelector<HTMLInputElement>('input[type=url]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit() {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await render();
  }

  it('muestra las entregas con el destino y lo que respondió el receptor, como texto', async () => {
    deliveriesRequest().flush([delivery(1, { status: 'failed', responseCode: 500, responseBody: '<script>alert(1)</script>' })]);
    await render();

    const row = el().querySelector('tbody tr')!;
    expect(row.textContent).toContain('https://tienda.com/hooks');
    expect(row.textContent).toContain('Fallida');
    expect(row.textContent).toContain('<script>alert(1)</script>');
    expect(row.querySelector('script')).toBeNull();
  });

  it('filtrar entregas vuelve a pedirlas con el estado', async () => {
    deliveriesRequest().flush([]);
    await render();
    button('Fallidas').click();
    await render();
    const req = deliveriesRequest();
    expect(req.request.params.toString()).toBe('status=failed&take=50');
    req.flush([]);
  });

  it('si las entregas no cargan, lo dice sin romper la pantalla', async () => {
    const { body, init } = problem(500, 'Error interno');
    deliveriesRequest().flush(body, init);
    await render();
    expect(el().textContent).toContain('No pudimos cargar las entregas.');
    expect(el().textContent).toContain('https://tienda.com/hooks');
  });

  it('no deja crear una suscripción por http', async () => {
    deliveriesRequest().flush([]);
    await openForm();
    typeUrl('http://tienda.com/hooks');
    await submit();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('https://');
  });

  it('con "Todos" envía *, y muestra el secreto una vez', async () => {
    deliveriesRequest().flush([]);
    await openForm();
    typeUrl(' https://tienda.com/nuevo ');
    el().querySelector<HTMLInputElement>('fieldset input[type=checkbox]')!.click();
    await render();
    await submit();

    const req = http.expectOne('/api/webhooks/subscriptions');
    expect(req.request.body).toEqual({ url: 'https://tienda.com/nuevo', eventTypes: ['*'] });
    req.flush({ id: 2, url: 'https://tienda.com/nuevo', eventTypes: ['*'], secret: 'whsec_123', createdAt: '2026-12-06T00:00:00Z' });
    await render();
    http.expectOne('/api/webhooks/subscriptions').flush([]);
    await render();

    expect(el().querySelector<HTMLInputElement>('app-one-time-secret input')!.value).toBe('whsec_123');
  });

  it('envía solo los eventos marcados', async () => {
    deliveriesRequest().flush([]);
    await openForm();
    typeUrl('https://tienda.com/nuevo');
    const boxes = [...el().querySelectorAll<HTMLInputElement>('fieldset label')].filter((l) => l.textContent?.trim() === 'order.status_changed');
    boxes[0].querySelector('input')!.click();
    await render();
    await submit();

    const req = http.expectOne('/api/webhooks/subscriptions');
    expect(req.request.body.eventTypes).toEqual(['order.status_changed']);
    req.flush({ id: 2, url: 'https://tienda.com/nuevo', eventTypes: ['order.status_changed'], secret: 'whsec_1', createdAt: '2026-12-06T00:00:00Z' });
    await render();
    http.expectOne('/api/webhooks/subscriptions').flush([]);
  });

  it('desactivar pide confirmación', async () => {
    deliveriesRequest().flush([]);
    await render();
    button('Desactivar').click();
    await render();
    http.expectNone('/api/webhooks/subscriptions/1');

    button('Sí, desactivar').click();
    await render();
    http.expectOne('/api/webhooks/subscriptions/1').flush(null, { status: 204, statusText: 'No Content' });
    await render();
    http.expectOne('/api/webhooks/subscriptions').flush([]);
  });
});
