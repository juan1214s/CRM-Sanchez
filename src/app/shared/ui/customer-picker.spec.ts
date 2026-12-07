import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { fakeSummary, paged } from '../../testing/customer-fakes';
import { render } from '../../testing/fakes';
import { CustomerPicker } from './customer-picker';

describe('CustomerPicker', () => {
  let fixture: ComponentFixture<CustomerPicker>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CustomerPicker);
    await render();
  });

  afterEach(() => http.verify());

  const input = () => fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  async function type(text: string) {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    await wait(320);
  }

  function key(name: string) {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: name }));
  }

  it('busca después de dejar de escribir y elige con flechas y Enter', async () => {
    await type('la');
    const req = http.expectOne((r) => r.url === '/api/customers');
    expect(req.request.params.get('text')).toBe('la');
    req.flush(paged([fakeSummary(), fakeSummary({ id: 8, firstName: 'Lady', lastName: null, email: 'lady@x.com' })]));
    await render();

    expect(fixture.nativeElement.querySelectorAll('[role=option]').length).toBe(2);
    key('ArrowDown');
    key('Enter');
    await render();

    expect(fixture.componentInstance.selected()?.id).toBe(8);
    expect(input().value).toBe('Lady');
    expect(fixture.nativeElement.querySelector('[role=listbox]')).toBeNull();
  });

  it('escribir de nuevo borra la elección y conserva lo escrito', async () => {
    fixture.componentInstance.selected.set(fakeSummary());
    await render();
    expect(input().value).toBe('Laura Gómez');

    await type('Laura G');
    http.expectOne((r) => r.url === '/api/customers').flush(paged([]));
    await render();

    expect(fixture.componentInstance.selected()).toBeNull();
    expect(input().value).toBe('Laura G');
    expect(fixture.nativeElement.textContent).toContain('Ningún cliente coincide');
  });

  it('ignora la respuesta de una búsqueda vieja que llega tarde', async () => {
    await type('a');
    const old = http.expectOne((r) => r.url === '/api/customers');
    await type('ana');
    http.expectOne((r) => r.params.get('text') === 'ana').flush(paged([fakeSummary({ id: 1, firstName: 'Ana' })]));
    old.flush(paged([fakeSummary({ id: 2, firstName: 'Alberto' })]));
    await render();

    expect(fixture.nativeElement.textContent).toContain('Ana');
    expect(fixture.nativeElement.textContent).not.toContain('Alberto');
  });
});
