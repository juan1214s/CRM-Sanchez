import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CrmTask } from '../../core/api/task-types';
import { TasksApi } from '../../core/data/tasks-api';

/** Cuántas tareas abiertas se piden para armar el panel. Es el máximo de página de la API. */
const OPEN_TASKS_SAMPLE = 100;
const SHOWN = 5;

/**
 * Panel "Para hoy" del listado de clientes: tareas abiertas vencidas o que vencen hoy.
 *
 * La API no filtra por fecha límite, así que se piden las tareas abiertas (hasta 100) y se
 * filtran aquí. Con más de 100 tareas abiertas el panel podría omitir alguna; la sección
 * Tareas muestra todas.
 */
@Component({
  selector: 'app-today-tasks-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe],
  templateUrl: './today-tasks-panel.html',
})
export class TodayTasksPanel {
  private readonly api = inject(TasksApi);

  protected readonly tasks = rxResource({
    stream: () => this.api.list({ status: 'open', page: 1, pageSize: OPEN_TASKS_SAMPLE }),
  });
  private readonly completed = signal<ReadonlySet<number>>(new Set());
  protected readonly failed = signal(false);

  protected readonly due = computed(() => {
    if (!this.tasks.hasValue()) return [];
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return this.tasks
      .value()
      .items.filter((t) => t.dueAt && new Date(t.dueAt) <= endOfToday && !this.completed().has(t.id))
      .sort((a, b) => a.dueAt!.localeCompare(b.dueAt!))
      .slice(0, SHOWN);
  });

  protected overdue(task: CrmTask): boolean {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return !!task.dueAt && new Date(task.dueAt) < startOfToday;
  }

  /** Marca la tarea como hecha. Desaparece del panel al instante; si la API falla, vuelve. */
  protected async complete(task: CrmTask): Promise<void> {
    this.failed.set(false);
    this.completed.update((ids) => new Set(ids).add(task.id));
    try {
      await firstValueFrom(this.api.complete(task.id));
    } catch {
      this.completed.update((ids) => {
        const next = new Set(ids);
        next.delete(task.id);
        return next;
      });
      this.failed.set(true);
    }
  }
}
