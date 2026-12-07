import { CrmTask } from '../../core/api/task-types';
import { groupOpenTasks } from './task-groups';

const task = (id: number, dueAt: string | null): CrmTask => ({
  id,
  customerId: 7,
  title: `t${id}`,
  dueAt,
  status: 'open',
  assignedTo: null,
  createdAt: '2026-11-01T00:00:00Z',
  completedAt: null,
});

describe('groupOpenTasks', () => {
  // 6 de diciembre de 2026, 15:00 hora local.
  const now = new Date(2026, 11, 6, 15, 0);
  const local = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();

  it('reparte en vencidas, hoy, próximas y sin fecha, en ese orden', () => {
    const groups = groupOpenTasks([task(1, local(5, 23)), task(2, local(6, 9)), task(3, local(6, 23)), task(4, local(7, 0)), task(5, null)], now);
    expect(groups.map((g) => [g.id, g.tasks.map((t) => t.id)])).toEqual([
      ['overdue', [1]],
      ['today', [2, 3]],
      ['upcoming', [4]],
      ['undated', [5]],
    ]);
  });

  it('una tarea de hoy cuya hora ya pasó sigue en Hoy', () => {
    expect(groupOpenTasks([task(1, local(6, 9))], now)[0].id).toBe('today');
  });

  it('omite los grupos vacíos', () => {
    expect(groupOpenTasks([task(1, null)], now).map((g) => g.label)).toEqual(['Sin fecha']);
    expect(groupOpenTasks([], now)).toEqual([]);
  });
});
