'use client';

import { CalendarSync, ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Viewer } from '@/lib/db';
import { addDays, addMonths, dayOf, formatDateTime, formatDay, formatMonth } from '@/lib/format';
import type { CalendarEvent } from '@/lib/types';
import { Empty, Item, PageHead, Section, Tabs, useRecords, type Row } from './records';

const FILTERS = [['todos', 'Todos'], ['compartidos', 'Compartidos'], ['privados', 'Solo míos']] as const;

export function CalendarView({ viewer, events }: { viewer: Viewer; events: CalendarEvent[] }) {
  const { today } = viewer;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('todos');
  const records = useRecords({ viewer, data: { events: events as Row[] } });

  const shown = events.filter((e) => filter === 'todos' || (filter === 'privados') === (e.private_to !== null));
  const covers = (e: CalendarEvent, d: string) => dayOf(e.starts_at) <= d && d <= dayOf(e.ends_at ?? e.starts_at);
  const first = `${month}-01`;
  const start = addDays(first, -((new Date(first).getUTCDay() + 6) % 7)); // Semana desde el lunes.
  const cells = Array.from({ length: addDays(start, 35).startsWith(month) ? 42 : 35 }, (_, i) => addDays(start, i));
  const list = day ? shown.filter((e) => covers(e, day)) : shown.filter((e) => dayOf(e.ends_at ?? e.starts_at) >= today).slice(0, 20);
  const go = (n: number) => {
    setMonth(addMonths(month, n));
    setDay(null);
  };

  return (
    <div className="grid gap-5 sm:gap-6">
      <PageHead title="Agenda" subtitle="Planes de los dos y los de cada uno.">
        <button className="nl-btn-primary" onClick={() => records.create('events', { starts_at: `${day ?? today}T18:00` })}>
          <Plus size={16} aria-hidden /> Nuevo evento
        </button>
      </PageHead>

      <section className="nl-card flex items-start gap-3 p-4">
        <CalendarSync size={20} className="mt-0.5 shrink-0 text-accent-strong" aria-hidden />
        <div className="text-sm">
          <h2 className="font-bold">Google Calendar no está conectado</h2>
          <p className="text-muted">Faltan las credenciales de Google Cloud. Mientras tanto, los eventos que creen aquí se guardan solo en Nuestro Lugar.</p>
        </div>
      </section>

      <Tabs label="Filtrar eventos" tabs={FILTERS} value={filter} onChange={setFilter} />

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section className="nl-card min-w-0 p-3 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <button className="icon-button" aria-label="Mes anterior" onClick={() => go(-1)}>
              <ChevronLeft size={18} aria-hidden />
            </button>
            <h2 className="font-bold first-letter:uppercase">{formatMonth(month)}</h2>
            <button className="icon-button" aria-label="Mes siguiente" onClick={() => go(1)}>
              <ChevronRight size={18} aria-hidden />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted" aria-hidden>
            {['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((d) => {
              const count = shown.filter((e) => covers(e, d)).length;
              return (
                <button
                  key={d}
                  aria-pressed={d === day}
                  aria-current={d === today ? 'date' : undefined}
                  aria-label={`${formatDay(d)}${count ? `, ${count} ${count === 1 ? 'evento' : 'eventos'}` : ''}`}
                  className={`grid min-h-12 content-center justify-items-center gap-1 rounded-xl text-sm sm:min-h-16 ${d === day ? 'bg-accent-strong text-white' : 'hover:bg-black/5'} ${d === today ? 'font-bold ring-2 ring-accent-strong ring-inset' : ''} ${d.startsWith(month) ? '' : 'text-muted opacity-60'}`}
                  onClick={() => setDay(d === day ? null : d)}
                >
                  {Number(d.slice(8))}
                  <span className="flex h-1.5 gap-0.5">
                    {Array.from({ length: Math.min(3, count) }, (_, i) => (
                      <span key={i} className={`size-1.5 rounded-full ${d === day ? 'bg-white' : 'bg-accent'}`} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <Section
          title={day ? formatDay(day) : 'Próximos eventos'}
          action={
            day && (
              <button className="nl-link" onClick={() => setDay(null)}>
                Ver próximos
              </button>
            )
          }
        >
          {list.map((e) => (
            <Item key={e.id} title={e.title} lines={[formatDateTime(e.starts_at), e.notes]} onOpen={() => records.view('events', e.id)}>
              {e.private_to && <Lock size={15} className="shrink-0 text-muted" aria-label="Solo lo ves tú" />}
            </Item>
          ))}
          {list.length === 0 && <Empty>{day ? 'No hay eventos este día.' : 'No hay eventos próximos.'}</Empty>}
        </Section>
      </div>
      {records.window}
    </div>
  );
}
