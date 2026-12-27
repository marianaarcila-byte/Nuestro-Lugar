'use client';

import { Check, Plus, RotateCcw, Square, SquareCheck } from 'lucide-react';
import { clearBought, setBought, setService, setTaskStatus } from '@/app/data-actions';
import type { Viewer } from '@/lib/db';
import { daysBetween, formatCOP, formatDay } from '@/lib/format';
import { byDue, taskStatus } from '@/lib/tasks';
import type { Service, ShoppingItem, Task } from '@/lib/types';
import { Bar, Empty, Item, PageHead, Section, useRecords, useRun, type Row } from './records';

type Props = { viewer: Viewer; tasks: Task[]; shopping: ShoppingItem[]; services: Service[] };
const STATUS = { pendiente: ['Pendiente', 'badge-warn'], completada: ['Hecha', 'badge-good'], no_realizada: ['No realizada', 'badge-bad'] } as const;
const PRIORITY = ['Alta', 'Media', 'Baja'];

/** Recordatorio dentro de la app: qué tan cerca está la fecha. */
function dueText(due: string | null, today: string) {
  if (!due) return null;
  const days = daysBetween(today, due);
  if (days < 0) return `Venció el ${formatDay(due)}`;
  return days === 0 ? 'Para hoy' : days === 1 ? 'Para mañana' : `Para el ${formatDay(due)}`;
}

export function HomeView({ viewer, tasks: saved, shopping, services }: Props) {
  const { run, pending } = useRun();
  const { today } = viewer;
  const name = (id: string | null) => viewer.people.find((p) => p.id === id)?.name ?? 'Ambos';
  const tasks = saved.map((t) => ({ ...t, status: taskStatus(t, today) })).sort((a, b) => Number(a.status !== 'pendiente') - Number(b.status !== 'pendiente') || byDue(a, b));
  const items = [...shopping].sort((a, b) => Number(a.bought) - Number(b.bought) || PRIORITY.indexOf(a.priority ?? 'Media') - PRIORITY.indexOf(b.priority ?? 'Media'));
  const bills = [...services].sort((a, b) => Number(a.status === 'pagado') - Number(b.status === 'pagado') || byDue(a, b));
  const doneCount = tasks.filter((t) => t.status === 'completada').length;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const urgent = [...tasks.filter((t) => t.status === 'pendiente'), ...bills.filter((s) => s.status !== 'pagado')].filter((x) => x.due && x.due <= today).length;

  const records = useRecords({
    viewer,
    data: { tasks: tasks as Row[], shopping_items: shopping as Row[], services: services as Row[] },
    extra: (entityName, row) => {
      if (entityName === 'tasks') {
        const current = tasks.find((t) => t.id === row.id)?.status;
        return (
          <div className="flex flex-wrap gap-2">
            {(['completada', 'pendiente', 'no_realizada'] as const).map((s) => (
              <button key={s} className="tab" aria-pressed={current === s} disabled={pending} onClick={() => run(() => setTaskStatus(row.id, s), 'Tarea actualizada')}>
                {STATUS[s][0]}
              </button>
            ))}
          </div>
        );
      }
      if (entityName === 'services') {
        return (
          <button className="nl-btn-soft justify-self-start" disabled={pending} onClick={() => run(() => setService(row.id, 'next'), 'Listo para el próximo mes')}>
            <RotateCcw size={15} aria-hidden /> Programar para el próximo mes
          </button>
        );
      }
      return null;
    },
  });

  return (
    <div className="grid gap-5 sm:gap-6">
      <PageHead title="Hogar" subtitle={urgent ? `${urgent} ${urgent === 1 ? 'pendiente vence' : 'pendientes vencen'} hoy o antes.` : 'Tareas, compras y servicios de la casa.'}>
        <button className="nl-btn-primary" onClick={() => records.create('tasks')}>
          <Plus size={16} aria-hidden /> Nueva tarea
        </button>
      </PageHead>

      {tasks.length > 0 && (
        <section className="nl-card grid gap-3 p-5 sm:grid-cols-[1fr_14rem] sm:items-center">
          <div>
            <h2 className="text-lg font-bold">{percent}% de tareas al día</h2>
            <p className="text-sm text-muted">
              {doneCount} de {tasks.length}
            </p>
          </div>
          <Bar percent={percent} />
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Tareas">
          {tasks.map((t) => {
            const [label, tone] = STATUS[t.status as keyof typeof STATUS] ?? STATUS.pendiente;
            return (
              <Item
                key={t.id}
                title={t.title}
                done={t.status === 'completada'}
                lines={[[name(t.assignee_id), t.frequency, t.status === 'pendiente' ? dueText(t.due, today) : t.due && t.frequency !== 'Una vez' && `Vuelve el ${formatDay(t.due)}`].filter(Boolean).join(' · '), t.notes]}
                onOpen={() => records.view('tasks', t.id)}
              >
                {t.status === 'pendiente' ? (
                  <button className="icon-button border border-line bg-white text-accent-strong" aria-label={`Marcar «${t.title}» como hecha`} disabled={pending} onClick={() => run(() => setTaskStatus(t.id, 'completada'), 'Tarea hecha')}>
                    <Check size={17} aria-hidden />
                  </button>
                ) : (
                  <span className={`badge ${tone}`}>{label}</span>
                )}
              </Item>
            );
          })}
          {tasks.length === 0 && <Empty>Agreguen la primera tarea. Las que se repiten vuelven a aparecer cuando les toca.</Empty>}
        </Section>

        <Section
          title="Lista de compras"
          action={
            <button className="nl-link" onClick={() => records.create('shopping_items')}>
              <Plus size={15} aria-hidden /> Agregar
            </button>
          }
        >
          {items.map((s) => (
            <Item key={s.id} title={s.qty ? `${s.name} (${s.qty})` : s.name} done={s.bought} lines={[[s.category, s.priority && `Prioridad ${s.priority.toLowerCase()}`].filter(Boolean).join(' · '), s.notes]} onOpen={() => records.view('shopping_items', s.id)}>
              <button className="icon-button border border-line bg-white text-accent-strong" aria-label={s.bought ? `Volver a poner ${s.name} como pendiente` : `Marcar ${s.name} como comprado`} disabled={pending} onClick={() => run(() => setBought(s.id, !s.bought))}>
                {s.bought ? <SquareCheck size={17} aria-hidden /> : <Square size={17} aria-hidden />}
              </button>
            </Item>
          ))}
          {items.length === 0 && <Empty>No falta nada por comprar.</Empty>}
          {items.some((s) => s.bought) && (
            <button className="nl-link justify-self-start" disabled={pending} onClick={() => run(clearBought)}>
              Quitar lo ya comprado
            </button>
          )}
        </Section>
      </div>

      <Section
        title="Servicios y mantenimiento"
        action={
          <button className="nl-link" onClick={() => records.create('services')}>
            <Plus size={15} aria-hidden /> Agregar
          </button>
        }
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {bills.map((s) => {
            const paid = s.status === 'pagado';
            return (
              <Item key={s.id} title={s.name} lines={[[s.kind, s.amount !== null && formatCOP(s.amount)].filter(Boolean).join(' · '), [name(s.assignee_id), paid ? s.due && formatDay(s.due) : dueText(s.due, today)].filter(Boolean).join(' · ')]} onOpen={() => records.view('services', s.id)}>
                <button className={`badge min-h-9 ${paid ? 'badge-good' : 'badge-warn'}`} aria-label={`${s.name}: ${paid ? 'pagado, cambiar a pendiente' : 'pendiente, marcar como pagado'}`} disabled={pending} onClick={() => run(() => setService(s.id, paid ? 'pendiente' : 'pagado'))}>
                  {paid ? 'Pagado' : 'Pendiente'}
                </button>
              </Item>
            );
          })}
        </div>
        {bills.length === 0 && <Empty>Agreguen arriendo, internet o mantenimientos para no olvidar cuándo vencen.</Empty>}
      </Section>
      {records.window}
    </div>
  );
}
