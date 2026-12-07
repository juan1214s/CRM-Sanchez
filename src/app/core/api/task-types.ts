/** Contratos de la API para tareas (TaskDtos.cs; docs/api/tareas.md de la API). */

export type TaskStatus = 'open' | 'done';

export const TASK_LIMITS = { title: 300, assignedTo: 100 } as const;

export interface CrmTask {
  id: number;
  customerId: number;
  title: string;
  dueAt: string | null;
  status: TaskStatus;
  /** Texto libre: la API no lo liga a un usuario. */
  assignedTo: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface TaskSearch {
  customerId?: number;
  status?: TaskStatus;
  page?: number;
  pageSize?: number;
}

export interface CreateTaskRequest {
  customerId: number;
  title: string;
  /** ISO 8601 con zona horaria; la API lo guarda en UTC. */
  dueAt?: string | null;
  assignedTo?: string | null;
}
