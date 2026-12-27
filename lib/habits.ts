import { addDays } from './format';
import type { HabitStatus } from './types';

/**
 * Días completados seguidos. El descanso no suma ni corta la racha, y hoy sin
 * marcar tampoco la corta.
 */
export function streak(log: Record<string, HabitStatus>, today: string) {
  let count = 0;
  for (let day = log[today] ? today : addDays(today, -1); ; day = addDays(day, -1)) {
    if (log[day] === 'completado') count++;
    else if (log[day] !== 'descanso') return count;
  }
}
