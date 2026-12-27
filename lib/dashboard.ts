import 'server-only';
import { today } from './format';
import type { Member } from './member';
import { createClient } from './supabase/server';

export type Message = { id: string; author_id: string; body: string; reply_to: string | null; created_at: string };
type Task = { id: string; title: string; assignee_id: string | null; frequency: string | null; due: string | null };
type CalendarEvent = { id: string; title: string; starts_at: string; private_to: string | null };
type Expense = { amount: number; paid_by: string };
type Goal = { id: string; title: string; target: number; goal_entries: { amount: number }[] };

function rows<T>(result: { data: unknown; error: { code: string; message: string } | null }): T[] {
  if (result.error) throw new Error(`No se pudo cargar Inicio: ${result.error.code} ${result.error.message}`);
  return (result.data ?? []) as T[];
}

/** Todo pasa por RLS: lo privado de la otra persona nunca llega hasta aquí. */
export async function getDashboard(member: Member) {
  const supabase = await createClient();
  const month = today().slice(0, 7);

  const [people, messages, tasks, events, expenses, goals] = await Promise.all([
    supabase.from('members').select('id, name'),
    supabase.from('messages').select('id, author_id, body, reply_to, created_at').order('created_at', { ascending: false }).limit(50),
    supabase.from('tasks').select('id, title, assignee_id, frequency, due').eq('status', 'pendiente').order('due', { nullsFirst: false }).limit(3),
    supabase.from('events').select('id, title, starts_at, private_to').gte('starts_at', new Date().toISOString()).order('starts_at').limit(3),
    supabase.from('expenses').select('amount, paid_by').gte('spent_on', `${month}-01`).lte('spent_on', today()),
    supabase.from('goals').select('id, title, target, goal_entries(amount)').gt('target', 0).order('title').limit(2),
  ]);

  const members = rows<{ id: string; name: string }>(people);
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const paid = rows<Expense>(expenses);
  return {
    names,
    partnerName: members.find((m) => m.id !== member.id)?.name ?? 'tu pareja',
    messages: rows<Message>(messages),
    tasks: rows<Task>(tasks),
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
