import { CalendarHeart } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MODULE_ICONS } from '@/components/icons';
import { MessagesCard } from '@/components/messages-card';
import { getDashboard } from '@/lib/dashboard';
import { daysSince, formatCOP, formatDateTime, formatDay } from '@/lib/format';
import { getMember } from '@/lib/member';
import { visibleModules, type ModuleId } from '@/lib/modules';

export default async function HomePage() {
  const member = await getMember();
  if (!member) return null; // El layout ya explica qué falta.
  const { names, partnerName, messages, tasks, events, spending, goals } = await getDashboard(member);
  const days = daysSince(process.env.RELATIONSHIP_START);
  const shortcuts = visibleModules(member.person).filter((m) => m.owner !== null || m.id === 'finanzas' || m.id === 'hitos');

  return (
    <div className="grid gap-5 sm:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hola, {member.name}</h1>
        {days !== null && (
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-xs text-muted">
            <CalendarHeart size={16} className="text-accent" aria-hidden />
            <span>
              <strong className="text-main">{days} días</strong> construyendo juntos
            </span>
          </p>
        )}
      </div>

      <MessagesCard myId={member.id} partnerName={partnerName} names={names} messages={messages} />

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card id="calendario" title="Próximos eventos" link="Ver agenda">
          {events.map((e) => (
            <div key={e.id} className="nl-inset">
              <p className="text-sm font-semibold break-words">{e.title}</p>
              <p className="mt-1 text-xs text-muted">
                {formatDateTime(e.starts_at)} · {e.private_to ? 'Solo tú' : 'Compartido'}
              </p>
            </div>
          ))}
          {events.length === 0 && <Empty>No hay eventos próximos.</Empty>}
        </Card>

        <Card id="tareas" title="Tareas pendientes" link="Ir a Hogar">
          {tasks.map((t) => (
            <div key={t.id} className="nl-inset">
              <p className="text-sm font-semibold break-words">{t.title}</p>
              <p className="mt-1 text-xs text-muted">
                {[t.assignee_id ? names[t.assignee_id] : 'Ambos', t.frequency, t.due && formatDay(t.due)].filter(Boolean).join(' · ')}
              </p>
            </div>
          ))}
          {tasks.length === 0 && <Empty>No hay tareas pendientes.</Empty>}
        </Card>

        <Card id="finanzas" title="Gastos de este mes" link="Ver finanzas">
          <div className="rounded-xl bg-accent-soft p-4">
            <p className="text-xs text-muted">Entre los dos</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{formatCOP(spending.total)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {spending.byPerson.map((p) => (
              <div key={p.name} className="nl-inset">
                <p className="text-xs text-muted">Pagó {p.name}</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums">{formatCOP(p.amount)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card id="metas" title="Metas en progreso" link="Ver todas">
            <div className="grid gap-4 sm:grid-cols-2">
              {goals.map((g) => (
                <div key={g.id} className="nl-inset">
                  <p className="flex justify-between gap-2 text-sm font-semibold">
                    {g.title} <span className="text-accent-strong">{g.percent}%</span>
                  </p>
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full border border-line bg-white">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${g.percent}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-muted tabular-nums">
                    {formatCOP(g.saved)} de {formatCOP(g.target)}
                  </p>
                </div>
              ))}
            </div>
            {goals.length === 0 && <Empty>Todavía no hay metas.</Empty>}
          </Card>
        </div>
        <section className="nl-card p-5">
          <h2 className="mb-4 text-sm font-bold">Accesos rápidos</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {shortcuts.map((m) => {
              const Icon = MODULE_ICONS[m.id];
              return (
                <Link key={m.id} href={`/${m.id}`} className={`nl-inset nl-inset-link ${m.owner ? 'col-span-2' : ''}`}>
                  <Icon size={17} className="mb-1 text-accent" aria-hidden />
                  <span className="text-xs font-semibold">{m.name}</span>
                  {m.owner && <span className="text-xs text-muted"> · Solo tú</span>}
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function Card({ id, title, link, children }: { id: ModuleId; title: string; link: string; children: ReactNode }) {
  const Icon = MODULE_ICONS[id];
  return (
    <section className="nl-card h-full p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Icon size={17} className="text-accent" aria-hidden /> {title}
        </h2>
        <Link href={`/${id}`} className="nl-link">
          {link}
        </Link>
      </div>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}
