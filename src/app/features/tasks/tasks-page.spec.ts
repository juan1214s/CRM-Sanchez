import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CrmTask } from '../../core/api/task-types';
import { fakeDetail, paged } from '../../testing/customer-fakes';
import { problem, render } from '../../testing/fakes';
import { TasksPage } from './tasks-page';

const task = (id: number, dueAt: string | null, overrides: Partial<CrmTask> = {}): CrmTask => ({
  id,
  customerId: 7,
  title: `Tarea ${id}`,
  dueAt,
  status: 'open',
  assignedTo: null,
  createdAt: '2026-11-01T00:00:00Z',
  completedAt: null,
  ...overrides,
});

describe('TasksPage', () => {
  let fixture: ComponentFixture<TasksPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TasksPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TasksPage);
  });

  afterEach(() => http.verify());

  const el = () => fixture.nativeElement as HTMLElement;
  const yesterday = () => new Date(Date.now() - 86_400_000).toISOString();
  const nextWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString();

  /** Responde las tareas y los nombres de cliente que piden las filas. */
  async function loadOpen(tasks: CrmTask[], total = tasks.length) {
    await render();
    const req = http.expectOne((r) => r.url === '/api/tasks');
    expect(req.request.params.get('status')).toBe('open');
    req.flush(paged(tasks, 1, 100, total));
    await render();
    for (const id of new Set(tasks.map((t) => t.customerId))) http.expectOne(`/api/customers/${id}`).flush(fakeDetail({ id }));
    await render();
  }

  it('agrupa las pendientes y muestra el nombre del cliente', async () => {
    await loadOpen([task(1, yesterday()), task(2, nextWeek()), task(3, null)]);

    const headings = [...el().querySelectorAll('h2')].map((h) => [...h.querySelectorAll('span')].map((s) => s.textContent?.trim()));
    expect(headings).toEqual([
      ['Vencidas', '1'],
      ['Próximas', '1'],
      ['Sin fecha', '1'],
    ]);
    expect(el().textContent).toContain('Laura Gómez');
  });

  it('completar quita la tarea y, si la API falla, la devuelve con un aviso', async () => {
    await loadOpen([task(1, null), task(2, null)]);
    el().querySelector<HTMLInputElement>('input[aria-label="Completar: Tarea 1"]')!.click();
    await render();
    expect(el().textContent).not.toContain('Tarea 1');

    const { body, init } = problem(400, 'La tarea ya estaba completada.');
    http.expectOne('/api/tasks/1/complete').flush(body, init);
    await render();

    expect(el().textContent).toContain('Tarea 1');
    expect(el().querySelector('[role=alert]')?.textContent).toContain('La tarea ya estaba completada.');
  });

  it('con más de 100 pendientes ofrece cargar más y suma la página siguiente', async () => {
    await loadOpen([task(1, null)], 101);
    const more = [...el().querySelectorAll('button')].find((b) => b.textContent?.includes('Cargar más'))!;
    more.click();
    await render();

    const req = http.expectOne((r) => r.url === '/api/tasks');
    expect(req.request.params.get('page')).toBe('2');
    req.flush(paged([task(2, null)], 2, 100, 101));
    await render();

    expect(el().textContent).toContain('Tarea 1');
    expect(el().textContent).toContain('Tarea 2');
  });

  it('la vista de hechas pide solo las completadas, paginadas', async () => {
    fixture.componentRef.setInput('vista', 'hechas');
    fixture.componentRef.setInput('page', '2');
    await render();

    const req = http.expectOne((r) => r.url === '/api/tasks');
    expect(req.request.params.toString()).toBe('status=done&page=2&pageSize=20');
    req.flush(paged([task(5, null, { status: 'done', completedAt: '2026-12-01T10:00:00Z' })], 2, 20, 21));
    await render();
    http.expectOne('/api/customers/7').flush(fakeDetail());
    await render();

    expect(el().textContent).toContain('Página 2 de 2');
  });

  it('sin pendientes lo dice', async () => {
    await loadOpen([]);
    expect(el().textContent).toContain('No hay nada pendiente');
  });
});
