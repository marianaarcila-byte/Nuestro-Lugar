import { addDays, nextMonthDay } from './format';
import type { Task } from './types';

/** Una tarea que se repite vuelve a estar pendiente cuando llega su próxima fecha. */
export function taskStatus(task: Task, today: string) {
  const repeats = task.frequency === 'Diaria' || task.frequency === 'Semanal' || task.frequency === 'Mensual';
  return task.status !== 'pendiente' && repeats && task.due !== null && task.due <= today ? 'pendiente' : task.status;
}

export function nextDue(task: Pick<Task, 'frequency' | 'due'>, today: string) {
  // Conserva el día acordado aunque se marque antes; si ya pasó, cuenta desde hoy.
  const from = task.due && task.due > today ? task.due : today;
  if (task.frequency === 'Diaria') return addDays(from, 1);
  if (task.frequency === 'Semanal') return addDays(from, 7);
  if (task.frequency === 'Mensual') return nextMonthDay(from);
  return task.due;
}

export const byDue = (a: { due: string | null }, b: { due: string | null }) => (a.due ?? '9999').localeCompare(b.due ?? '9999');
