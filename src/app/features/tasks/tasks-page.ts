import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PagedResult, pageCount } from '../../core/api/paging';
import { problemMessage } from '../../core/api/problem';
import { CrmTask } from '../../core/api/task-types';
import { TasksApi } from '../../core/data/tasks-api';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { CustomerLink } from '../../shared/ui/customer-link';
import { groupOpenTasks } from './task-groups';
import { NewTaskForm } from './new-task-form';

/** Las abiertas se piden de a 100 (el máximo de la API) para poder agruparlas completas. */
const OPEN_PAGE_SIZE = 100;
const DONE_PAGE_SIZE = 20;

/**
 * Sección Tareas (GET /api/tasks).
 *
 * - Pendientes (`/tareas`): agrupadas en Vencidas, Hoy, Próximas y Sin fecha. Si hay más de 100,
 *   "Cargar más" trae la página siguiente y la suma a los grupos.
 * - Hechas (`/tareas?vista=hechas&page=2`): paginadas.
 *
 * Completar una tarea la quita de la lista al instante; si la API falla, vuelve a aparecer.
 */
@Component({
  selector: 'app-tasks-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, AppAlert, AppButton, CustomerLink, NewTaskForm],
  templateUrl: './tasks-page.html',
})
export class TasksPage {
  private readonly api = inject(TasksApi);
  private readonly router = inject(Router);

  /** Query params. */
  readonly vista = input<string>();
  readonly page = input<string>();

  protected readonly showDone = computed(() => this.vista() === 'hechas');

  // Pendientes
  protected readonly openPage = signal(1);
  protected readonly open = rxResource({
    params: () => (this.showDone() ? undefined : { page: this.openPage() }),
    stream: ({ params }) => this.api.list({ status: 'open', page: params.page, pageSize: OPEN_PAGE_SIZE }),
  });
  /** Páginas acumuladas de pendientes: la 1 reemplaza, las siguientes se suman. */
  private readonly openItems = linkedSignal<PagedResult<CrmTask> | undefined, CrmTask[]>({
    source: () => (this.open.hasValue() ? this.open.value() : undefined),
    computation: (result, previous) => {
      if (!result) return previous?.value ?? [];
      return result.page === 1 ? result.items : [...(previous?.value ?? []), ...result.items];
    },
  });
  private readonly completing = signal<ReadonlySet<number>>(new Set());
  protected readonly groups = computed(() => groupOpenTasks(this.openItems().filter((t) => !this.completing().has(t.id))));
  protected readonly openTotal = computed(() => (this.open.hasValue() ? this.open.value().total - this.completing().size : null));
  protected readonly hasMoreOpen = computed(() => {
    const r = this.open.hasValue() ? this.open.value() : undefined;
    return !!r && r.page * r.pageSize < r.total;
  });

  // Hechas
  protected readonly donePage = computed(() => {
    const n = Number(this.page());
    return Number.isInteger(n) && n >= 1 ? n : 1;
  });
  protected readonly done = rxResource({
    params: () => (this.showDone() ? { page: this.donePage() } : undefined),
    stream: ({ params }) => this.api.list({ status: 'done', page: params.page, pageSize: DONE_PAGE_SIZE }),
  });
  protected readonly donePages = computed(() => (this.done.hasValue() ? pageCount(this.done.value()) : 1));

  protected readonly creating = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = computed(() => {
    const error = this.showDone() ? this.done.error() : this.open.error();
    return error ? problemMessage(error, 'No pudimos cargar las tareas.') : null;
  });

  protected show(vista: 'pendientes' | 'hechas'): void {
    void this.router.navigate([], { queryParams: { vista: vista === 'hechas' ? 'hechas' : null, page: null } });
  }

  protected goToDonePage(page: number): void {
    void this.router.navigate([], { queryParams: { page }, queryParamsHandling: 'merge' });
  }

  protected created(): void {
    this.creating.set(false);
    this.reloadOpen();
  }

  protected async complete(task: CrmTask): Promise<void> {
    this.error.set(null);
    this.completing.update((ids) => new Set(ids).add(task.id));
    try {
      await firstValueFrom(this.api.complete(task.id));
    } catch (error) {
      this.completing.update((ids) => {
        const next = new Set(ids);
        next.delete(task.id);
        return next;
      });
      this.error.set(problemMessage(error, 'No pudimos completar la tarea.'));
    }
  }

  protected reloadOpen(): void {
    this.completing.set(new Set());
    if (this.openPage() === 1) this.open.reload();
    else this.openPage.set(1);
  }
}
