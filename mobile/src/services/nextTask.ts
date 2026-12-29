import type { TaskResponse } from '@/types/api';

/** The open task that comes up soonest; when none is still ahead, the first open one. */
export function nextTask(tasks: TaskResponse[], now = new Date()): TaskResponse | undefined {
  const open = tasks.filter((task) => task.status === 'PENDING');
  const ahead = open
    .filter((task) => task.dueAt && new Date(task.dueAt) >= now)
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!));
  return ahead[0] ?? open[0];
}
