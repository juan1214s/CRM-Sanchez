import { CrmTask } from '../../../core/api/task-types';
import { sortTasks } from './customer-tasks';

const task = (id: number, status: CrmTask['status'], dueAt: string | null, completedAt: string | null = null): CrmTask => ({
  id,
  customerId: 7,
  title: `t${id}`,
  dueAt,
  status,
  assignedTo: null,
  createdAt: '2026-11-01T00:00:00Z',
  completedAt,
});

describe('sortTasks', () => {
  it('pone las abiertas primero, por fecha límite, y las sin fecha al final', () => {
    const sorted = sortTasks([
      task(1, 'done', null, '2026-11-02T00:00:00Z'),
      task(2, 'open', null),
      task(3, 'open', '2026-12-10T00:00:00Z'),
      task(4, 'open', '2026-12-01T00:00:00Z'),
      task(5, 'done', null, '2026-11-05T00:00:00Z'),
    ]);
    expect(sorted.map((t) => t.id)).toEqual([4, 3, 2, 5, 1]);
  });
});
