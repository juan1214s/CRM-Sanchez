import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../../core/api/problem';
import { CrmTask, TASK_LIMITS } from '../../../core/api/task-types';
import { TasksApi } from '../../../core/data/tasks-api';
import { AppButton } from '../../../shared/ui/button';
import { AppField, AppLabel } from '../../../shared/ui/field';

/**
 * Tareas del cliente: las abiertas primero (por fecha límite) y luego las hechas.
 * Crear (POST /api/tasks) y completar (POST /api/tasks/{id}/complete) recargan la lista.
 */
@Component({
  selector: 'app-customer-tasks',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, AppButton, AppField, AppLabel],
  templateUrl: './customer-tasks.html',
})
export class CustomerTasks {
  private readonly api = inject(TasksApi);

  readonly customerId = input.required<number>();

  protected readonly limits = TASK_LIMITS;
  protected readonly tasks = rxResource({
    params: () => this.customerId(),
    stream: ({ params }) => this.api.list({ customerId: params, page: 1, pageSize: 50 }),
  });
  protected readonly sorted = computed(() => (this.tasks.hasValue() ? sortTasks(this.tasks.value().items) : []));

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(TASK_LIMITS.title)]],
    dueAt: [''],
    assignedTo: ['', Validators.maxLength(TASK_LIMITS.assignedTo)],
  });
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected overdue(task: CrmTask): boolean {
    return task.status === 'open' && !!task.dueAt && new Date(task.dueAt) < new Date();
  }

  protected async create(): Promise<void> {
    const v = this.form.getRawValue();
    if (!v.title.trim() || this.busy()) return;
    await this.run(async () => {
      await firstValueFrom(
        this.api.create({
          customerId: this.customerId(),
          title: v.title.trim(),
          // datetime-local llega sin zona; Date lo interpreta en la hora del navegador.
          dueAt: v.dueAt ? new Date(v.dueAt).toISOString() : null,
          assignedTo: v.assignedTo.trim() || null,
        }),
      );
      this.form.reset();
      this.creating.set(false);
    }, 'No pudimos crear la tarea.');
  }

  protected async complete(task: CrmTask): Promise<void> {
    await this.run(() => firstValueFrom(this.api.complete(task.id)).then(() => undefined), 'No pudimos completar la tarea.');
  }

  private async run(work: () => Promise<void>, fallback: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      this.tasks.reload();
    } catch (error) {
      this.error.set(problemMessage(error, fallback));
    } finally {
      this.busy.set(false);
    }
  }
}

/** Abiertas antes que hechas; dentro de las abiertas, la que vence antes primero (sin fecha al final). */
export function sortTasks(tasks: CrmTask[]): CrmTask[] {
  return [...tasks].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
    if (a.status === 'open') return (a.dueAt ?? '9999').localeCompare(b.dueAt ?? '9999');
    return (b.completedAt ?? '').localeCompare(a.completedAt ?? '');
  });
}
