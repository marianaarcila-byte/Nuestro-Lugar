'use client';

import { Check, Flame, Lock, Minus, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { setHabit } from '@/app/data-actions';
import type { Viewer } from '@/lib/db';
import { addDays, formatDay } from '@/lib/format';
import { streak } from '@/lib/habits';
import type { Habit, HabitLog, HabitStatus } from '@/lib/types';
import { Bar, Empty, PageHead, useRecords, useRun, type Row } from './records';

const STATUS = { completado: ['Completado', Check, 'bg-accent-strong text-white'], descanso: ['Descanso', Minus, 'bg-accent-soft text-accent-strong'], no_realizado: ['No realizado', X, 'bg-rose-50 text-rose-800'] } as const;
const weekday = (day: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', weekday: 'short' }).format(new Date(day)).slice(0, 2);

export function HabitsView({ viewer, habits, logs }: { viewer: Viewer; habits: Habit[]; logs: HabitLog[] }) {
  const { today } = viewer;
  const [day, setDay] = useState(today);
  const { run, pending } = useRun();
  const records = useRecords({ viewer, data: { habits: habits as Row[] } });
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const byHabit = new Map(habits.map((h) => [h.id, {} as Record<string, HabitStatus>]));
  for (const log of logs) {
    const days = byHabit.get(log.habit_id);
    if (days) days[log.day] = log.status;
  }
  const done = habits.filter((h) => byHabit.get(h.id)?.[day] === 'completado').length;
  const due = habits.filter((h) => byHabit.get(h.id)?.[day] !== 'descanso').length;
  const percent = due ? Math.round((done / due) * 100) : 0;

  return (
    <div className="grid gap-5 sm:gap-6">
      <PageHead
        title="Mis hábitos"
        subtitle={
          <span className="flex items-center gap-1.5">
            <Lock size={14} aria-hidden /> Solo tú puedes ver esta página.
          </span>
        }
      >
        <button className="nl-btn-primary" onClick={() => records.create('habits')}>
          <Plus size={16} aria-hidden /> Nuevo hábito
        </button>
      </PageHead>

      {habits.length > 0 && (
        <>
          <section className="nl-card grid gap-4 p-5">
            <div role="group" aria-label="Día" className="grid grid-cols-7 gap-1">
              {week.map((d) => (
                <button key={d} className="tab grid place-items-center px-0 py-1.5 leading-tight" aria-pressed={d === day} aria-label={d === today ? 'Hoy' : formatDay(d)} onClick={() => setDay(d)}>
                  <span className="text-xs font-medium">{weekday(d)}</span>
                  <span>{Number(d.slice(8))}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-2">
              <p className="flex justify-between text-sm">
                <strong>{day === today ? 'Hoy' : formatDay(day)}</strong>
                <span className="text-muted">
                  {done} de {due} completados
                </span>
              </p>
              <Bar percent={percent} />
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            {habits.map((h) => {
              const log = byHabit.get(h.id) ?? {};
              const count = streak(log, today);
              return (
                <section key={h.id} className="nl-card grid content-start gap-4 p-5">
                  <button className="min-h-11 text-left" onClick={() => records.view('habits', h.id)}>
                    <span className="block font-bold break-words">{h.name}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      {h.frequency} · <Flame size={13} className={count ? 'text-accent-strong' : ''} aria-hidden />
                      {count === 1 ? 'Racha de 1 día' : `Racha de ${count} días`}
                    </span>
                  </button>
                  <div className="grid grid-cols-7 gap-1">
                    {week.map((d) => {
                      const status = log[d];
                      const [label, Icon, tone] = status ? STATUS[status] : (['Sin marcar', null, 'border border-line bg-app'] as const);
                      return (
                        <span key={d} role="img" aria-label={`${formatDay(d)}: ${label}`} title={`${formatDay(d)}: ${label}`} className={`grid h-8 place-items-center rounded-lg ${tone}`}>
                          {Icon && <Icon size={15} aria-hidden />}
                        </span>
                      );
                    })}
                  </div>
                  <div role="group" aria-label={`${h.name}, ${day === today ? 'hoy' : formatDay(day)}`} className="flex flex-wrap gap-1.5">
                    {(Object.keys(STATUS) as HabitStatus[]).map((s) => (
                      <button key={s} className="tab border border-line" aria-pressed={log[day] === s} disabled={pending} onClick={() => run(() => setHabit(h.id, day, log[day] === s ? null : s))}>
                        {STATUS[s][0]}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
      {habits.length === 0 && (
        <div className="nl-card p-5">
          <Empty>Agrega un hábito y márcalo cada día. Los descansos no cortan la racha.</Empty>
        </div>
      )}
      {records.window}
    </div>
  );
}
