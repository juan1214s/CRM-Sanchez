import { CrmTask } from '../../core/api/task-types';

export type TaskGroupId = 'overdue' | 'today' | 'upcoming' | 'undated';

export interface TaskGroup {
  id: TaskGroupId;
  label: string;
  tasks: CrmTask[];
}

const LABELS: Record<TaskGroupId, string> = {
  overdue: 'Vencidas',
  today: 'Hoy',
  upcoming: 'Próximas',
  undated: 'Sin fecha',
};

/**
 * Reparte las tareas abiertas en Vencidas, Hoy, Próximas y Sin fecha, según el día local del
 * navegador (la API guarda las fechas en UTC). Conserva el orden que trae la API (por fecha
 * límite) y omite los grupos vacíos.
 *
 * "Vencida" es lo que vencía antes de hoy: una tarea de hoy a las 9:00 sigue en Hoy a las 15:00,
 * porque se lee como "lo de hoy", no como un retraso.
 */
export function groupOpenTasks(tasks: CrmTask[], now: Date = new Date()): TaskGroup[] {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const groups: Record<TaskGroupId, CrmTask[]> = { overdue: [], today: [], upcoming: [], undated: [] };
  for (const task of tasks) {
    if (!task.dueAt) groups.undated.push(task);
    else {
      const due = new Date(task.dueAt);
      if (due < startOfToday) groups.overdue.push(task);
      else if (due < startOfTomorrow) groups.today.push(task);
      else groups.upcoming.push(task);
    }
  }
  return (Object.keys(LABELS) as TaskGroupId[])
    .filter((id) => groups[id].length > 0)
    .map((id) => ({ id, label: LABELS[id], tasks: groups[id] }));
}
