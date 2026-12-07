import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { fakeSummary } from '../../testing/customer-fakes';
import { render } from '../../testing/fakes';
import { NewTaskForm } from './new-task-form';

describe('NewTaskForm', () => {
  let fixture: ComponentFixture<NewTaskForm>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewTaskForm],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NewTaskForm);
    await render();
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;

  function typeTitle(text: string) {
    const input = el().querySelector<HTMLInputElement>('input[formControlName=title]')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
  }

  async function submit() {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await render();
  }

  it('exige elegir el cliente', async () => {
    typeTitle('Llamar');
    await submit();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Elige el cliente');
  });

  it('crea la tarea para el cliente elegido y avisa', async () => {
    let created = false;
    fixture.componentInstance.created.subscribe(() => (created = true));
    (fixture.componentInstance as unknown as { customer: { set(c: unknown): void } }).customer.set(fakeSummary());
    typeTitle('  Llamar para confirmar  ');
    await submit();

    const req = http.expectOne('/api/tasks');
    expect(req.request.body).toEqual({ customerId: 7, title: 'Llamar para confirmar', dueAt: null, assignedTo: null });
    req.flush({});
    await render();

    expect(created).toBe(true);
  });
});
