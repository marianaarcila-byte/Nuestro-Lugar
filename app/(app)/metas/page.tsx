import type { Metadata } from 'next';
import { GoalsView } from '@/components/goals-view';
import { allRows, getViewer } from '@/lib/db';
import { today } from '@/lib/format';
import { requireModule } from '@/lib/member';
import { createClient } from '@/lib/supabase/server';
import type { Goal, GoalEntry } from '@/lib/types';

export const metadata: Metadata = { title: 'Metas y sueños' };

export default async function Page() {
  const { member } = await requireModule('metas');
  const db = await createClient();
  const [viewer, goals, entries] = await Promise.all([
    getViewer(member, today()),
    allRows<Goal>((a, b) => db.from('goals').select('*').order('title').order('id').range(a, b)),
    allRows<GoalEntry>((a, b) => db.from('goal_entries').select('*').order('created_at', { ascending: false }).order('id').range(a, b)),
  ]);
  return <GoalsView viewer={viewer} goals={goals} entries={entries} />;
}
