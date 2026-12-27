import type { Metadata } from 'next';
import { HabitsView } from '@/components/habits-view';
import { allRows, getViewer } from '@/lib/db';
import { addDays, today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { Habit, HabitLog } from '@/lib/types';

export const metadata: Metadata = { title: 'Privado' };

export default async function Page() {
  const { member } = await requireModule('habitos');
  const db = await createClient();
  const since = addDays(today(), -400);
  const [viewer, habits, logs] = await Promise.all([
    getViewer(member, today()),
    allRows<Habit>((a, b) => db.from('habits').select('*').order('name').order('id').range(a, b)),
    allRows<HabitLog>((a, b) => db.from('habit_logs').select('habit_id, day, status').gte('day', since).order('habit_id').order('day').range(a, b)),
  ]);
  return <HabitsView viewer={viewer} habits={habits} logs={logs} />;
}
