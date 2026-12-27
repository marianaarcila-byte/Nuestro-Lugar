import 'server-only';
import { allRows, rows } from './db';
import { addMonths, today } from './format';
import type { Member } from './member';
import { createClient } from './supabase/server';
import { byDue, taskStatus } from './tasks';
import type { Task } from './types';

export type Message = { id: string; author_id: string; body: string; reply_to: string | null; created_at: string };
type CalendarEvent = { id: string; title: string; starts_at: string; private_to: string | null };
type Expense = { amount: number; paid_by: string };
type Goal = { id: string; title: string; target: number; goal_entries: { amount: number }[] };

/** Todo pasa por RLS: lo privado de la otra persona nunca llega hasta aquí. */
export async function getDashboard(member: Member) {
  const supabase = await createClient();
  const month = today().slice(0, 7);

  const [people, messages, tasks, events, expenses, goals] = await Promise.all([
    supabase.from('members').select('id, name'),
    supabase.from('messages').select('id, author_id, body, reply_to, created_at').order('created_at', { ascending: false }).limit(50),
    allRows<Task>((a, b) => supabase.from('tasks').select('*').order('id').range(a, b)),
    supabase.from('events').select('id, title, starts_at, private_to').gte('starts_at', new Date().toISOString()).order('starts_at').limit(3),
    allRows<Expense>((a, b) => supabase.from('expenses').select('amount, paid_by').gte('spent_on', `${month}-01`).lt('spent_on', `${addMonths(month, 1)}-01`).order('id').range(a, b)),
    supabase.from('goals').select('id, title, target, goal_entries(amount)').gt('target', 0).order('title').limit(2),
  ]);

  const members = rows<{ id: string; name: string }>(people);
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const paid = expenses;
  return {
    names,
    partnerName: members.find((m) => m.id !== member.id)?.name ?? 'tu pareja',
    messages: rows<Message>(messages),
    tasks: tasks.filter((t) => taskStatus(t, today()) === 'pendiente').sort(byDue).slice(0, 3),
    events: rows<CalendarEvent>(events),
    spending: {
      total: paid.reduce((sum, e) => sum + e.amount, 0),
      byPerson: members.map((m) => ({
        name: m.name,
        amount: paid.filter((e) => e.paid_by === m.id).reduce((sum, e) => sum + e.amount, 0),
      })),
    },
    goals: rows<Goal>(goals).map((g) => {
      const saved = g.goal_entries.reduce((sum, e) => sum + e.amount, 0);
      return { ...g, saved, percent: Math.max(0, Math.min(100, Math.round((saved / g.target) * 100))) };
    }),
  };
}
