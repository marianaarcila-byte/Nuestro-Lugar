'use client';

import { Lock, Plus } from 'lucide-react';
import type { Viewer } from '@/lib/db';
import { dayOf, formatCOP, formatDay } from '@/lib/format';
import type { Goal, GoalEntry } from '@/lib/types';
import { Bar, Empty, Item, PageHead, useRecords, type Row } from './records';

export function GoalsView({ viewer, goals, entries }: { viewer: Viewer; goals: Goal[]; entries: GoalEntry[] }) {
  const of = (id: string) => entries.filter((e) => e.goal_id === id);
  const records = useRecords({
    viewer,
    data: { goals: goals as Row[], goal_entries: entries as Row[] },
    extra: (name, row) =>
      name === 'goals' && (
        <div className="grid gap-2">
          <p className="text-sm font-bold">Aportes</p>
          {of(row.id).map((e) => (
            <Item key={e.id} title={formatCOP(e.amount)} lines={[formatDay(dayOf(e.created_at))]} onOpen={() => records.view('goal_entries', e.id)} />
          ))}
          {of(row.id).length === 0 && <Empty>Todavía no hay aportes.</Empty>}
        </div>
      ),
  });

  return (
    <div className="grid gap-5 sm:gap-6">
      <PageHead title="Metas y sueños" subtitle="Lo que quieren lograr y cuánto llevan.">
        <button className="nl-btn-primary" onClick={() => records.create('goals')}>
          <Plus size={16} aria-hidden /> Nueva meta
        </button>
      </PageHead>
      <div className="grid gap-5 md:grid-cols-2">
        {goals.map((g) => {
          const saved = of(g.id).reduce((sum, e) => sum + e.amount, 0);
          const target = g.target ?? 0;
          const percent = target ? Math.floor((saved / target) * 100) : 0;
          return (
            <section key={g.id} className="nl-card grid content-start gap-3 p-5">
              <button className="min-h-11 text-left" onClick={() => records.view('goals', g.id)}>
                <span className="flex items-start justify-between gap-2">
                  <span className="font-bold break-words">{g.title}</span>
                  <span className="font-bold text-accent-strong">{percent}%</span>
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                  {g.private_to && <Lock size={13} aria-hidden />}
                  {[g.category, g.private_to ? 'Solo tú la ves' : (viewer.people.find((p) => p.id === g.owner_id)?.name ?? 'De los dos')].filter(Boolean).join(' · ')}
                </span>
              </button>
              <Bar percent={percent} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted tabular-nums">
                  {formatCOP(saved)} de {formatCOP(target)}
                </p>
                {saved >= target && target > 0 ? (
                  <span className="badge badge-good">¡Lograda!</span>
                ) : (
                  <button className="nl-btn-soft" onClick={() => records.create('goal_entries', { goal_id: g.id })}>
                    <Plus size={15} aria-hidden /> Aportar
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {goals.length === 0 && (
        <div className="nl-card p-5">
          <Empty>Creen la primera meta y vayan sumando aportes.</Empty>
        </div>
      )}
      {records.window}
    </div>
  );
}
