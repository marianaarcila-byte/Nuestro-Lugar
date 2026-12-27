'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { deleteEntity, saveEntity, uploadPhoto, type Result } from '@/app/data-actions';
import type { Viewer } from '@/lib/db';
import { entity, toInput, type EntityName, type Field } from '@/lib/entities';
import { formatCOP, formatDateTime, formatDay } from '@/lib/format';
import { Modal, useToast } from './ui';

export type Row = { id: string } & Record<string, unknown>;

/** Ejecuta una acción del servidor y avisa cómo salió. `run` devuelve si funcionó. */
export function useRun() {
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>, success?: string) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const result = await action().catch((): Result => ({ ok: false, error: 'No hay conexión. Intenta de nuevo.' }));
        if (!result.ok) toast(result.error, true);
        else if (result.message ?? success) toast(result.message ?? success ?? '');
        resolve(result.ok);
      }),
    );
  return { run, pending };
}

/* ---------- Formularios ---------- */

export function Labeled({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`nl-label ${wide ? 'sm:col-span-2' : ''}`}>
      {label}
      {children}
    </label>
  );
}

type FormProps = {
  onSubmit: (values: Record<string, string>, form: FormData) => Promise<Result>;
  onDone: () => void;
  onCancel: () => void;
  children: ReactNode;
};

/** Formulario de una ventana: si algo falla, muestra por qué y conserva lo escrito. */
export function RecordForm({ onSubmit, onDone, onCancel, children }: FormProps) {
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const toast = useToast();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values = Object.fromEntries([...form].filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    setError('');
    start(async () => {
      const result = await onSubmit(values, form).catch((): Result => ({ ok: false, error: 'No hay conexión. Lo que escribiste sigue aquí.' }));
      if (!result.ok) return setError(result.error);
      // En la misma transición que los datos nuevos: la ventana se cierra con la lista ya al día.
      start(() => {
        toast(result.message ?? 'Guardado');
        onDone();
      });
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="nl-btn-soft" onClick={onCancel}>
          Cancelar
        </button>
        <button className="nl-btn-primary" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}

/** Reduce la foto en el navegador; de paso se pierden sus datos de ubicación. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('sin imagen'))), 'image/jpeg', 0.82));
}

function FieldInput({ field, value, viewer }: { field: Field; value: string; viewer: Viewer }) {
  const common = { name: field.name, defaultValue: value, required: field.required, className: 'nl-input' };
  switch (field.type) {
    case 'hidden':
      return <input type="hidden" name={field.name} value={value} />;
    case 'textarea':
      return (
        <Labeled label={field.label} wide>
          <textarea {...common} rows={3} maxLength={5000} placeholder={field.placeholder} />
        </Labeled>
      );
    case 'select':
      return (
        <Labeled label={field.label}>
          <select {...common}>
            {!field.required && !value && <option value="">Sin definir</option>}
            {field.options?.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </Labeled>
      );
    case 'member':
      return (
        <Labeled label={field.label}>
          <select {...common}>
            {!field.required && <option value="">{field.empty}</option>}
            {viewer.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Labeled>
      );
    case 'private':
      return (
        <Labeled label={field.label}>
          <select {...common}>
            <option value="">Los dos</option>
            <option value="yes">Solo yo</option>
          </select>
        </Labeled>
      );
    case 'photo':
      return (
        <div className="grid gap-2 sm:col-span-2">
          <Labeled label={value ? 'Cambiar foto' : field.label}>
            <input type="file" name="photo_file" accept="image/*" className="nl-input" />
          </Labeled>
          <input type="hidden" name={field.name} value={value} />
          {value && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="photo_remove" value="yes" className="size-4 accent-accent-strong" /> Quitar la foto actual
            </label>
          )}
        </div>
      );
    default: {
      const type = { date: 'date', datetime: 'datetime-local', text: 'text', money: 'text', int: 'text' }[field.type];
      const numeric = field.type === 'money' || field.type === 'int';
      return (
        <Labeled label={field.type === 'money' ? `${field.label} (COP)` : field.label} wide={field.type === 'text' && field.required}>
          <input {...common} type={type} inputMode={numeric ? 'numeric' : undefined} maxLength={type === 'text' ? 200 : undefined} placeholder={field.placeholder} />
        </Labeled>
      );
    }
  }
}

/* ---------- Ventana de un registro ---------- */

type State = { mode: 'create'; name: EntityName; preset: Record<string, string> } | { mode: 'view' | 'edit'; name: EntityName; id: string } | null;
type Options = {
  viewer: Viewer;
  /** Filas cargadas de cada tipo: la ventana siempre muestra la versión actual. */
  data: Partial<Record<EntityName, Row[]>>;
  photos?: Record<string, string>;
  /** Contenido propio de cada tipo dentro del detalle (abonos, reseñas, estados…). */
  extra?: (name: EntityName, row: Row) => ReactNode;
  canEdit?: (name: EntityName, row: Row) => boolean;
};

export function useRecords({ viewer, data, photos = {}, extra, canEdit }: Options) {
  const [state, setState] = useState<State>(null);
  const close = () => setState(null);
  const row = state && state.mode !== 'create' ? data[state.name]?.find((r) => r.id === state.id) : undefined;
  let window: ReactNode = null;

  if (state && (state.mode === 'create' || row)) {
    const definition = entity(state.name);
    const title = state.mode === 'create' ? definition.create : state.mode === 'edit' ? definition.edit : rowTitle(state.name, row, viewer);
    window = (
      <Modal title={state.mode === 'view' && title.length > 60 ? 'Detalle' : title} onClose={close}>
        {state.mode === 'view' && row ? (
          <Detail
            name={state.name}
            row={row}
            viewer={viewer}
            photos={photos}
            editable={canEdit?.(state.name, row) ?? true}
            onEdit={() => setState({ ...state, mode: 'edit' })}
            onClose={close}
          >
            {extra?.(state.name, row)}
          </Detail>
        ) : (
          <EntityForm key={state.name} name={state.name} row={row} preset={state.mode === 'create' ? state.preset : {}} viewer={viewer} onClose={close} />
        )}
      </Modal>
    );
  }

  return {
    window,
    create: (name: EntityName, preset: Record<string, string> = {}) => setState({ mode: 'create', name, preset }),
    view: (name: EntityName, id: string) => setState({ mode: 'view', name, id }),
    edit: (name: EntityName, id: string) => setState({ mode: 'edit', name, id }),
  };
}

type EntityFormProps = { name: EntityName; row?: Row; preset: Record<string, string>; viewer: Viewer; onClose: () => void };

function EntityForm({ name, row, preset, viewer, onClose }: EntityFormProps) {
  const { fields } = entity(name);
  const initial = (field: Field) => {
    if (row) return toInput(field, row[field.name]);
    if (preset[field.name] !== undefined) return preset[field.name] ?? '';
    if (field.initial === 'today') return viewer.today;
    if (field.initial === 'me') return viewer.me;
    if (field.initial === 'partner') return viewer.people.find((p) => p.id !== viewer.me)?.id ?? '';
    return field.initial ?? '';
  };

  async function submit(values: Record<string, string>, form: FormData): Promise<Result> {
    const photo = fields.find((f) => f.type === 'photo');
    const file = form.get('photo_file');
    if (photo) {
      if (values.photo_remove) values[photo.name] = '';
      if (file instanceof File && file.size > 0) {
        const blob = await shrink(file).catch(() => null);
        if (!blob) return { ok: false, error: 'No se pudo leer esa imagen. Prueba con una foto JPG o PNG.' };
        const upload = new FormData();
        upload.set('file', new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
        upload.set('folder', photo.folder ?? 'mine');
        const result = await uploadPhoto(upload);
        if ('error' in result) return { ok: false, error: result.error };
        values[photo.name] = result.path;
      }
    }
    return saveEntity(name, row?.id ?? null, values);
  }

  return (
    <RecordForm onSubmit={submit} onDone={onClose} onCancel={onClose}>
      {fields.map((field) => (
        <FieldInput key={field.name} field={field} value={initial(field)} viewer={viewer} />
      ))}
    </RecordForm>
  );
}

function display(field: Field, value: unknown, viewer: Viewer): string | null {
  if (field.type === 'private') return value ? 'Solo tú' : 'Los dos';
  if (field.type === 'member') return value ? (viewer.people.find((p) => p.id === value)?.name ?? null) : (field.empty ?? null);
  if (value === null || value === undefined || value === '') return null;
  if (field.type === 'money') return formatCOP(Number(value));
  if (field.type === 'date') return formatDay(String(value));
  if (field.type === 'datetime') return formatDateTime(String(value));
  return field.options?.find(([v]) => v === value)?.[1] ?? String(value);
}

/** El primer campo de cada tipo es su título. */
function rowTitle(name: EntityName, row: Row | undefined, viewer: Viewer) {
  const [first] = entity(name).fields;
  return (first && row && display(first, row[first.name], viewer)) ?? '';
}

type DetailProps = {
  name: EntityName;
  row: Row;
  viewer: Viewer;
  photos: Record<string, string>;
  editable: boolean;
  onEdit: () => void;
  onClose: () => void;
  children: ReactNode;
};

function Detail({ name, row, viewer, photos, editable, onEdit, onClose, children }: DetailProps) {
  const fields = entity(name).fields.slice(1);
  const title = rowTitle(name, row, viewer);
  const photo = photos[String(row.photo_path)];
  const long = fields.filter((f) => f.type === 'textarea' && row[f.name]);
  const facts = fields.flatMap((f) => {
    const text = ['textarea', 'hidden', 'photo'].includes(f.type) ? null : display(f, row[f.name], viewer);
    return text === null ? [] : [{ label: f.label, text }];
  });

  return (
    <div className="grid gap-4">
      {photo && <img src={photo} alt={title} className="max-h-80 w-full rounded-xl bg-app object-contain" />}
      {title.length > 60 && <p className="break-words whitespace-pre-line">{title}</p>}
      {facts.length > 0 && (
        <dl className="grid grid-cols-2 gap-3">
          {facts.map((f) => (
            <div key={f.label} className="nl-inset">
              <dt className="text-xs text-muted">{f.label}</dt>
              <dd className="text-sm font-semibold break-words">{f.text}</dd>
            </div>
          ))}
        </dl>
      )}
      {long.map((f) => (
        <div key={f.name} className="nl-inset">
          <p className="text-xs text-muted">{f.label}</p>
          <p className="mt-1 text-sm break-words whitespace-pre-line">{String(row[f.name])}</p>
        </div>
      ))}
      {children}
      {editable && <DetailActions onDelete={() => deleteEntity(name, row.id)} onEdit={onEdit} onDeleted={onClose} />}
    </div>
  );
}

/** Eliminar pide confirmación en el mismo lugar. */
export function DetailActions({ onDelete, onEdit, onDeleted }: { onDelete: () => Promise<Result>; onEdit: () => void; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const { run, pending } = useRun();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
      {confirming ? (
        <>
          <p className="text-sm font-semibold">¿Eliminar? No se puede deshacer.</p>
          <div className="ml-auto flex gap-2">
            <button className="nl-btn-soft" onClick={() => setConfirming(false)}>
              No
            </button>
            <button className="nl-btn-danger" disabled={pending} onClick={async () => (await run(onDelete, 'Eliminado')) && onDeleted()}>
              Sí, eliminar
            </button>
          </div>
        </>
      ) : (
        <>
          <button className="nl-btn-danger" onClick={() => setConfirming(true)}>
            <Trash2 size={15} aria-hidden /> Eliminar
          </button>
          <button className="nl-btn-primary" onClick={onEdit}>
            <Pencil size={15} aria-hidden /> Editar
          </button>
        </>
      )}
    </div>
  );
}

/* ---------- Piezas de las pantallas ---------- */

export function PageHead({ title, subtitle, children }: { title: string; subtitle: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function Tabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: readonly (readonly [T, string])[]; value: T; onChange: (tab: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {tabs.map(([id, text]) => (
        <button key={id} className="tab" aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

type ItemProps = { title: string; done?: boolean; lines?: (string | null | undefined | false)[]; onOpen?: () => void; children?: ReactNode; card?: boolean };

/** Fila que abre su detalle. Los botones propios van como hijos, a la derecha. */
export function Item({ title, done, lines = [], onOpen, children, card }: ItemProps) {
  const text = (
    <>
      <span className={`line-clamp-3 text-sm font-semibold break-words ${done ? 'text-muted line-through' : ''}`}>{title}</span>
      {lines.filter(Boolean).map((line, i) => (
        <span key={i} className="mt-0.5 line-clamp-2 text-xs break-words text-muted">
          {line}
        </span>
      ))}
    </>
  );
  return (
    <div className={`${card ? 'nl-card p-4' : 'nl-inset'} nl-inset-link flex items-center gap-3`}>
      {onOpen ? (
        <button className="min-h-11 min-w-0 flex-1 text-left" onClick={onOpen}>
          {text}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{text}</div>
      )}
      {children}
    </div>
  );
}

export function Section({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="nl-card grid min-w-0 content-start gap-3 p-5">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted">{children}</p>;

export function Bar({ percent, color }: { percent: number; color?: string }) {
  return (
    <div className="bar">
      <span style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: color }} />
    </div>
  );
}
