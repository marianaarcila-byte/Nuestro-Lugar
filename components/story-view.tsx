'use client';

import { Clapperboard, Heart, Lock, MailOpen, Plus, Shuffle, Star } from 'lucide-react';
import { useState, useTransition } from 'react';
import { addStarterQuestions, deleteLetter, drawQuestion, saveLetter, saveReview, setStatus } from '@/app/data-actions';
import type { Viewer } from '@/lib/db';
import { daysBetween, formatCOP, formatDay } from '@/lib/format';
import type { Letter, Media, Moment, Place, Question, Reason, Review } from '@/lib/types';
import { DetailActions, Empty, Item, Labeled, PageHead, RecordForm, Section, Tabs, useRecords, useRun, type Row } from './records';
import { Modal, useToast } from './ui';

type Props = {
  viewer: Viewer;
  days: number | null;
  reasons: Reason[];
  questions: Question[];
  letters: Letter[];
  places: Place[];
  media: Media[];
  reviews: Review[];
  /** null: falta ejecutar la migración 002. */
  moments: Moment[] | null;
  photos: Record<string, string>;
};
const TABS = [['general', 'General'], ['momentos', 'Momentos y álbum'], ['cartas', 'Cartas'], ['citas', 'Citas'], ['pelis', 'Películas y series']] as const;

export function StoryView({ viewer, days, reasons, questions, letters, places, media, reviews, moments, photos }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('general');
  const { run, pending } = useRun();
  const name = (id: string) => viewer.people.find((p) => p.id === id)?.name ?? '';

  const records = useRecords({
    viewer,
    photos,
    data: { reasons: reasons as Row[], questions: questions as Row[], places: places as Row[], media: media as Row[], moments: (moments ?? []) as Row[] },
    canEdit: (entityName, row) => entityName !== 'reasons' || row.author_id === viewer.me,
    extra: (entityName, row) => {
      if (entityName !== 'media') return null;
      const all = reviews.filter((r) => r.media_id === row.id);
      const mine = all.find((r) => r.author_id === viewer.me);
      return (
        <>
          {all
            .filter((r) => r.author_id !== viewer.me)
            .map((r) => (
              <div key={r.author_id} className="nl-inset">
                <p className="flex items-center justify-between text-sm font-semibold">
                  Reseña de {name(r.author_id)} <Stars rating={r.rating ?? 0} />
                </p>
                {r.body && <p className="mt-1 text-sm break-words whitespace-pre-line">{r.body}</p>}
              </div>
            ))}
          <ReviewForm key={row.id} mediaId={row.id} review={mine} />
        </>
      );
    },
  });

  return (
    <div className="grid gap-5 sm:gap-6">
      {days === null ? (
        <PageHead title="Relación" subtitle="Lo que han vivido y lo que quieren vivir juntos." />
      ) : (
        <section className="nl-card bg-linear-135 from-accent-soft to-white to-80% p-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{days} días juntos</h1>
          <p className="mt-1 text-sm text-muted">Lo que han vivido y lo que quieren vivir.</p>
        </section>
      )}
      <Tabs label="Secciones de Relación" tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'general' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Section title="Razones por las que nos queremos" action={<Add onClick={() => records.create('reasons')} />}>
            {reasons.map((r) => (
              <Item key={r.id} title={`“${r.body}”`} lines={[name(r.author_id)]} onOpen={() => records.view('reasons', r.id)} />
            ))}
            {reasons.length === 0 && <Empty>Escribe la primera. {viewer.people.find((p) => p.id !== viewer.me)?.name} la verá aquí.</Empty>}
          </Section>
          <Questions questions={questions} onAdd={() => records.create('questions')} onOpen={(id) => records.view('questions', id)} />
        </div>
      )}

      {tab === 'momentos' && <Moments moments={moments} photos={photos} viewer={viewer} onAdd={() => records.create('moments')} onOpen={(id) => records.view('moments', id)} />}
      {tab === 'cartas' && <Letters letters={letters} viewer={viewer} name={name} />}

      {tab === 'citas' && (
        <Section title="Citas y lugares" action={<Add onClick={() => records.create('places')} />}>
          <div className="grid gap-3 md:grid-cols-2">
            {[...places]
              .sort((a, b) => Number(a.status === 'realizada') - Number(b.status === 'realizada'))
              .map((p) => {
                const done = p.status === 'realizada';
                return (
                  <Item key={p.id} title={p.title} lines={[[p.kind, p.budget !== null && formatCOP(p.budget), p.location].filter(Boolean).join(' · '), p.notes]} onOpen={() => records.view('places', p.id)}>
                    <button className={`badge min-h-9 ${done ? 'badge-good' : 'badge-warn'}`} aria-label={`${p.title}: ${done ? 'realizada, cambiar a pendiente' : 'pendiente, marcar como realizada'}`} disabled={pending} onClick={() => run(() => setStatus('places', p.id, done ? 'pendiente' : 'realizada'))}>
                      {done ? 'Realizada' : 'Pendiente'}
                    </button>
                  </Item>
                );
              })}
          </div>
          {places.length === 0 && <Empty>Guarden aquí los planes que quieren hacer.</Empty>}
        </Section>
      )}

      {tab === 'pelis' && (
        <Section title="Películas y series" action={<Add onClick={() => records.create('media')} />}>
          <div className="grid gap-3 md:grid-cols-2">
            {media.map((m) => {
              const ratings = reviews.filter((r) => r.media_id === m.id && r.rating);
              return (
                <Item key={m.id} title={m.title} lines={[[m.kind, m.platform].filter(Boolean).join(' · '), ratings.map((r) => `${name(r.author_id)}: ${r.rating} de 5`).join(' · ')]} onOpen={() => records.view('media', m.id)}>
                  <span className={`badge ${m.status === 'Terminada' ? 'badge-good' : m.status === 'Viendo' ? 'badge-accent' : 'badge-plain'}`}>{m.status}</span>
                </Item>
              );
            })}
          </div>
          {media.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Clapperboard size={17} aria-hidden /> Agreguen lo que quieren ver y califíquenlo al terminar.
            </p>
          )}
        </Section>
      )}
      {records.window}
    </div>
  );
}

const Add = ({ onClick }: { onClick: () => void }) => (
  <button className="nl-link" onClick={onClick}>
    <Plus size={15} aria-hidden /> Agregar
  </button>
);

function Questions({ questions, onAdd, onOpen }: { questions: Question[]; onAdd: () => void; onOpen: (id: string) => void }) {
  const [drawn, setDrawn] = useState('');
  const [all, setAll] = useState(false);
  const [pending, start] = useTransition();
  const { run, pending: adding } = useRun();
  const toast = useToast();
  return (
    <Section title="Preguntas para conversar" action={<Add onClick={onAdd} />}>
      {questions.length === 0 ? (
        <>
          <Empty>Todavía no hay preguntas. Pueden escribir las suyas o empezar con una lista ya hecha.</Empty>
          <button className="nl-btn-soft justify-self-start" disabled={adding} onClick={() => run(addStarterQuestions)}>
            Agregar 20 preguntas
          </button>
        </>
      ) : (
        <>
          <div aria-live="polite">{drawn && <p className="rounded-xl bg-accent-soft p-4 font-medium">{drawn}</p>}</div>
          <button
            className="nl-btn-primary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await drawQuestion().catch(() => ({ error: 'No hay conexión. Intenta de nuevo.' }));
                if ('error' in result) toast(result.error, true);
                else setDrawn(result.question);
              })
            }
          >
            <Shuffle size={15} aria-hidden /> Sacar una pregunta
          </button>
          <p className="text-xs text-muted">No se repiten hasta que salgan todas.</p>
          <button className="nl-link justify-self-start" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Ocultar la lista' : `Ver las ${questions.length}`}
          </button>
          {all && questions.map((q) => <Item key={q.id} title={q.body} onOpen={() => onOpen(q.id)} />)}
        </>
      )}
    </Section>
  );
}

function Moments({ moments, photos, viewer, onAdd, onOpen }: { moments: Moment[] | null; photos: Record<string, string>; viewer: Viewer; onAdd: () => void; onOpen: (id: string) => void }) {
  if (moments === null) {
    return (
      <Section title="Falta un paso en Supabase">
        <p className="text-sm">
          Para guardar fechas especiales y fotos, abre Supabase → SQL Editor y ejecuta una vez el archivo <code>supabase/migrations/002_momentos.sql</code> del repositorio. No cambia nada de lo que ya tienen.
        </p>
      </Section>
    );
  }
  // El aniversario de cada fecha especial, este año o el próximo.
  const upcoming = moments
    .filter((m) => m.kind === 'fecha_especial')
    .map((m) => {
      const thisYear = `${viewer.today.slice(0, 4)}${m.happened_on.slice(4)}`;
      const next = m.happened_on >= viewer.today ? m.happened_on : thisYear >= viewer.today ? thisYear : `${Number(viewer.today.slice(0, 4)) + 1}${m.happened_on.slice(4)}`;
      return { ...m, left: daysBetween(viewer.today, next) };
    })
    .sort((a, b) => a.left - b.left);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
      <Section title="Línea de tiempo" action={<Add onClick={onAdd} />}>
        <ol className="grid gap-4">
          {moments.map((m) => {
            const photo = photos[m.photo_path ?? ''];
            return (
              <li key={m.id}>
                <button className="nl-inset nl-inset-link block w-full overflow-hidden text-left" onClick={() => onOpen(m.id)}>
                  {photo && <img src={photo} alt="" loading="lazy" className="mb-3 max-h-72 w-full rounded-lg object-cover" />}
                  <span className="flex items-center gap-2 text-xs text-muted">
                    {m.kind === 'fecha_especial' && <Heart size={14} className="text-accent-strong" aria-label="Fecha especial" />}
                    {formatDay(m.happened_on)}
                  </span>
                  <span className="block font-semibold break-words">{m.title}</span>
                  {m.notes && <span className="line-clamp-3 text-sm break-words whitespace-pre-line text-muted">{m.notes}</span>}
                </button>
              </li>
            );
          })}
        </ol>
        {moments.length === 0 && <Empty>Guarden aquí el primer recuerdo, con foto si quieren.</Empty>}
      </Section>
      <Section title="Próximas fechas especiales">
        {upcoming.map((m) => (
          <Item key={m.id} title={m.title} lines={[m.left === 0 ? '¡Es hoy!' : m.left === 1 ? 'Falta 1 día' : `Faltan ${m.left} días`]} onOpen={() => onOpen(m.id)} />
        ))}
        {upcoming.length === 0 && <Empty>Agreguen un momento de tipo «Fecha especial» para ver cuánto falta cada año.</Empty>}
      </Section>
    </div>
  );
}

function Letters({ letters, viewer, name }: { letters: Letter[]; viewer: Viewer; name: (id: string) => string }) {
  const [state, setState] = useState<{ mode: 'create' } | { mode: 'view' | 'edit'; id: string } | null>(null);
  const close = () => setState(null);
  const open = state && state.mode !== 'create' ? letters.find((l) => l.id === state.id) : undefined;
  const left = (l: Letter) => daysBetween(viewer.today, l.open_date);
  const countdown = (l: Letter) => (left(l) === 1 ? 'Falta 1 día' : `Faltan ${left(l)} días`);

  return (
    <Section title="Cartas para abrir después" action={<Add onClick={() => setState({ mode: 'create' })} />}>
      <div className="grid gap-3 md:grid-cols-2">
        {letters.map((l) => {
          const locked = left(l) > 0;
          return (
            <Item key={l.id} title={l.title} lines={[`De ${name(l.author_id)} · Se abre el ${formatDay(l.open_date)}`]} onOpen={() => setState({ mode: 'view', id: l.id })}>
              <span className={`badge ${locked ? 'badge-warn' : 'badge-good'}`}>
                {locked ? <Lock size={13} aria-hidden /> : <MailOpen size={13} aria-hidden />}
                {locked ? 'Sellada' : 'Para abrir'}
              </span>
            </Item>
          );
        })}
      </div>
      {letters.length === 0 && <Empty>Escribe una carta y elige qué día se podrá abrir.</Empty>}

      {state?.mode === 'create' && (
        <Modal title="Escribir carta" onClose={close}>
          <LetterForm onClose={close} />
        </Modal>
      )}
      {state && open && (
        <Modal title={state.mode === 'edit' ? 'Editar carta' : open.title} onClose={close}>
          {state.mode === 'edit' ? (
            <LetterForm letter={open} onClose={close} />
          ) : (
            <div className="grid gap-4">
              <p className="text-sm text-muted">
                De {name(open.author_id)} · Se abre el {formatDay(open.open_date)}
              </p>
              {open.body === null ? (
                <div className="grid justify-items-center gap-2 rounded-xl bg-amber-50 p-6 text-center text-amber-900">
                  <Lock size={28} aria-hidden />
                  <p className="font-bold">Esta carta sigue sellada</p>
                  <p className="text-sm">{countdown(open)} para poder leerla.</p>
                </div>
              ) : (
                <>
                  {left(open) > 0 && <p className="text-sm text-muted">Por ahora solo tú puedes leerla. {countdown(open)}.</p>}
                  <p className="nl-inset p-5 leading-relaxed break-words whitespace-pre-line">{open.body}</p>
                </>
              )}
              {open.author_id === viewer.me && <DetailActions onDelete={() => deleteLetter(open.id)} onEdit={() => setState({ mode: 'edit', id: open.id })} onDeleted={close} />}
            </div>
          )}
        </Modal>
      )}
    </Section>
  );
}

function LetterForm({ letter, onClose }: { letter?: Letter; onClose: () => void }) {
  return (
    <RecordForm onSubmit={(values) => saveLetter(letter?.id ?? null, values)} onDone={onClose} onCancel={onClose}>
      <Labeled label="Título" wide>
        <input name="title" required maxLength={200} className="nl-input" defaultValue={letter?.title} placeholder="Para nuestro aniversario" />
      </Labeled>
      <Labeled label="Se puede abrir desde" wide>
        <input name="open_date" type="date" required className="nl-input" defaultValue={letter?.open_date} />
      </Labeled>
      <Labeled label="Carta" wide>
        <textarea name="body" required rows={8} maxLength={20000} className="nl-input" defaultValue={letter?.body ?? ''} />
      </Labeled>
    </RecordForm>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex" role="img" aria-label={`${rating} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={15} className="text-amber-500" fill={n <= rating ? 'currentColor' : 'none'} aria-hidden />
      ))}
    </span>
  );
}

function ReviewForm({ mediaId, review }: { mediaId: string; review?: Review }) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [body, setBody] = useState(review?.body ?? '');
  const { run, pending } = useRun();
  return (
    <div className="nl-inset grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Tu reseña</p>
        <div role="group" aria-label="Calificación" className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className="grid size-9 place-items-center text-amber-500" aria-label={`${n} de 5`} aria-pressed={rating === n} onClick={() => setRating(n)}>
              <Star size={20} fill={n <= rating ? 'currentColor' : 'none'} aria-hidden />
            </button>
          ))}
        </div>
      </div>
      <textarea className="nl-input" rows={2} maxLength={5000} aria-label="Comentario" placeholder="¿Qué te pareció?" value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="nl-btn-soft justify-self-end" disabled={pending || rating === 0} onClick={() => run(() => saveReview(mediaId, rating, body))}>
        Guardar reseña
      </button>
    </div>
  );
}
