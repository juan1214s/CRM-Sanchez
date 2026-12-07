import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CustomerSummary } from '../../core/api/customer-types';
import { problemMessage } from '../../core/api/problem';
import { TASK_LIMITS } from '../../core/api/task-types';
import { TasksApi } from '../../core/data/tasks-api';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { CustomerPicker } from '../../shared/ui/customer-picker';
import { AppField, AppLabel } from '../../shared/ui/field';

/**
 * Alta de una tarea desde la sección Tareas (POST /api/tasks). A diferencia de la ficha, aquí
 * hay que elegir el cliente: toda tarea es sobre un cliente.
 */
@Component({
  selector: 'app-new-task-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel, CustomerPicker],
  templateUrl: './new-task-form.html',
})
export class NewTaskForm {
  private readonly api = inject(TasksApi);

  readonly created = output<void>();

  protected readonly limits = TASK_LIMITS;
  protected readonly customer = signal<CustomerSummary | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(TASK_LIMITS.title)]],
    dueAt: [''],
    assignedTo: ['', Validators.maxLength(TASK_LIMITS.assignedTo)],
  });
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async save(): Promise<void> {
    if (this.saving()) return;
    const customer = this.customer();
    const v = this.form.getRawValue();
    if (!customer) return this.error.set('Elige el cliente de la tarea.');
    if (!v.title.trim()) return this.error.set('Escribe qué hay que hacer.');
    if (this.form.invalid) return this.error.set(`El título admite hasta ${TASK_LIMITS.title} caracteres y el responsable hasta ${TASK_LIMITS.assignedTo}.`);

    this.saving.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.api.create({
          customerId: customer.id,
          title: v.title.trim(),
          // datetime-local llega sin zona; Date lo interpreta en la hora del navegador.
          dueAt: v.dueAt ? new Date(v.dueAt).toISOString() : null,
          assignedTo: v.assignedTo.trim() || null,
        }),
      );
      this.form.reset();
      this.customer.set(null);
      this.created.emit();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos crear la tarea.'));
    } finally {
      this.saving.set(false);
    }
  }
}
