'use client';

import { Download, Lock, Plus, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { gotIt, importCars } from '@/app/data-actions';
import type { Viewer } from '@/lib/db';
import { CAR_STATUS } from '@/lib/entities';
import { formatCOP, formatDay } from '@/lib/format';
import { readCars, type ImportResult } from '@/lib/import-cars';
import type { Business, Car, Hunt, Sale } from '@/lib/types';
import { Empty, Item, PageHead, Section, Tabs, useRecords, useRun, type Row } from './records';
import { Modal } from './ui';

type Props = { viewer: Viewer; cars: Car[]; sales: Sale[]; hunts: Hunt[]; businesses: Business[]; photos: Record<string, string> };
const TABS = [['coleccion', 'Colección'], ['caceria', 'Cacería'], ['ventas', 'Ventas'], ['negocios', 'Negocios']] as const;
const PAGE = 60;
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const statusLabel = (status: string) => CAR_STATUS[status as keyof typeof CAR_STATUS] ?? status;

export function CarsView({ viewer, cars, sales, hunts, businesses, photos }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('coleccion');
  const [importing, setImporting] = useState(false);
  const { run, pending } = useRun();
  const carOf = (id: string | null) => cars.find((c) => c.id === id);

  const records = useRecords({
    viewer,
    photos,
    data: { hw_items: cars as Row[], hw_sales: sales as Row[], hw_hunt: hunts as Row[], businesses: businesses as Row[] },
    extra: (name, row) => {
      if (name === 'hw_items' && row.status !== 'vendido' && row.status !== 'intercambiado')
        return (
          <button className="nl-btn-soft justify-self-start" onClick={() => records.create('hw_sales', { item_id: row.id })}>
            Registrar venta
          </button>
        );
      if (name === 'hw_sales') return <p className="text-sm text-muted">Carrito: {carOf(row.item_id as string | null)?.name ?? 'sin registrar'}. Eliminar la venta no devuelve el carrito a la colección.</p>;
      return null;
    },
  });
  const pendingHunts = hunts.filter((h) => h.status !== 'comprado');

  return (
    <div className="grid gap-5 sm:gap-6">
      <PageHead
        title="Hot Wheels y negocios"
        subtitle={
          <span className="flex items-center gap-1.5">
            <Lock size={14} aria-hidden /> Solo tú puedes ver esta página.
          </span>
        }
      >
        {tab === 'coleccion' && (
          <div className="flex flex-wrap gap-2">
            <button className="nl-btn-soft" onClick={() => setImporting(true)}>
              <Upload size={16} aria-hidden /> Importar
            </button>
            <button className="nl-btn-primary" onClick={() => records.create('hw_items')}>
              <Plus size={16} aria-hidden /> Agregar carrito
            </button>
          </div>
        )}
      </PageHead>
      <Tabs label="Secciones de Hot Wheels" tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'coleccion' && <Collection cars={cars} photos={photos} onOpen={(id) => records.view('hw_items', id)} />}

      {tab === 'caceria' && (
        <Section title="Lo que estás buscando" action={<Add onClick={() => records.create('hw_hunt')} />}>
          <div className="grid gap-3 md:grid-cols-2">
            {pendingHunts.map((h) => (
              <Item key={h.id} title={h.name} lines={[[h.ref, h.max_price !== null && `Máximo ${formatCOP(h.max_price)}`, h.priority && `Prioridad ${h.priority.toLowerCase()}`].filter(Boolean).join(' · '), h.notes]} onOpen={() => records.view('hw_hunt', h.id)}>
                <button className="nl-btn-soft shrink-0" disabled={pending} onClick={() => run(() => gotIt(h.id))}>
                  Lo conseguí
                </button>
              </Item>
            ))}
          </div>
          {pendingHunts.length === 0 && <Empty>Tu lista de cacería está vacía.</Empty>}
        </Section>
      )}

      {tab === 'ventas' && (
        <Section title={`Ventas: ${formatCOP(sales.reduce((sum, s) => sum + s.price, 0))}`}>
          {sales.map((s) => {
            const car = carOf(s.item_id);
            const gain = car && car.price !== null ? s.price - car.price : null;
            return (
              <Item key={s.id} title={car?.name ?? 'Carrito'} lines={[[formatDay(s.sold_on), s.buyer, gain !== null && `${gain >= 0 ? 'Ganancia' : 'Pérdida'} de ${formatCOP(Math.abs(gain))}`].filter(Boolean).join(' · ')]} onOpen={() => records.view('hw_sales', s.id)}>
                <span className="shrink-0 font-bold tabular-nums">{formatCOP(s.price)}</span>
              </Item>
            );
          })}
          {sales.length === 0 && <Empty>Para registrar una venta, abre un carrito de tu colección.</Empty>}
        </Section>
      )}

      {tab === 'negocios' && (
        <Section title="Ideas y oportunidades" action={<Add onClick={() => records.create('businesses')} />}>
          <div className="grid gap-3 md:grid-cols-2">
            {businesses.map((b) => (
              <Item
                key={b.id}
                title={b.title}
                lines={[
                  [b.kind, b.cost !== null && `Costo ${formatCOP(b.cost)}`, b.est_sale !== null && `Venta ${formatCOP(b.est_sale)}`].filter(Boolean).join(' · '),
                  b.cost !== null && b.est_sale !== null && `Margen estimado: ${formatCOP(b.est_sale - b.cost)}`,
                ]}
                onOpen={() => records.view('businesses', b.id)}
              />
            ))}
          </div>
          {businesses.length === 0 && <Empty>Anota aquí lotes, ideas y posibles ventas.</Empty>}
        </Section>
      )}

      {records.window}
      {importing && (
        <Modal title="Importar colección" onClose={() => setImporting(false)}>
          <Import cars={cars} onClose={() => setImporting(false)} />
        </Modal>
      )}
    </div>
  );
}

const Add = ({ onClick }: { onClick: () => void }) => (
  <button className="nl-link" onClick={onClick}>
    <Plus size={15} aria-hidden /> Agregar
  </button>
);

function Collection({ cars, photos, onOpen }: { cars: Car[]; photos: Record<string, string>; onOpen: (id: string) => void }) {
  const [filters, setFilters] = useState({ search: '', status: '', series: '', year: '', sort: 'name' });
  const [limit, setLimit] = useState(PAGE);
  const set = (change: Partial<typeof filters>) => {
    setFilters({ ...filters, ...change });
    setLimit(PAGE);
  };
  const words = plain(filters.search).split(/\s+/).filter(Boolean);
  const found = cars
    .filter((c) => {
      const text = plain([c.name, c.ref, c.series, c.year, c.notes].filter(Boolean).join(' '));
      return words.every((w) => text.includes(w)) && (!filters.status || c.status === filters.status) && (!filters.series || c.series === filters.series) && (!filters.year || String(c.year) === filters.year);
    })
    .sort((a, b) => (filters.sort === 'price' ? (b.price ?? 0) - (a.price ?? 0) : filters.sort === 'year' ? (b.year ?? 0) - (a.year ?? 0) : 0) || a.name.localeCompare(b.name, 'es'));
  const series = [...new Set(cars.flatMap((c) => c.series ?? []))].sort((a, b) => a.localeCompare(b, 'es'));
  const years = [...new Set(cars.flatMap((c) => c.year ?? []))].sort((a, b) => b - a);
  const owned = cars.filter((c) => c.status === 'en_coleccion' || c.status === 'en_venta');

  if (cars.length === 0) {
    return (
      <div className="nl-card p-5">
        <Empty>Agrega tu primer carrito o importa toda la colección desde un archivo CSV o JSON.</Empty>
      </div>
    );
  }
  return (
    <>
      <section className="nl-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input type="search" className="nl-input sm:col-span-2 lg:col-span-1" aria-label="Buscar" placeholder="Nombre, referencia…" value={filters.search} onChange={(e) => set({ search: e.target.value })} />
        <select className="nl-input" aria-label="Estado" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">Todos los estados</option>
          {Object.entries(CAR_STATUS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select className="nl-input" aria-label="Serie" value={filters.series} onChange={(e) => set({ series: e.target.value })}>
          <option value="">Todas las series</option>
          {series.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select className="nl-input" aria-label="Año" value={filters.year} onChange={(e) => set({ year: e.target.value })}>
          <option value="">Todos los años</option>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
        <select className="nl-input" aria-label="Ordenar" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
          <option value="name">Por nombre</option>
          <option value="year">Más nuevos</option>
          <option value="price">Mayor precio</option>
        </select>
      </section>
      <p className="text-sm text-muted" role="status">
        {found.length === cars.length ? `${cars.length} modelos` : `${found.length} de ${cars.length} modelos`} · {owned.reduce((n, c) => n + c.qty, 0)} piezas en tu poder, compradas por {formatCOP(owned.reduce((n, c) => n + c.qty * (c.price ?? 0), 0))}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {found.slice(0, limit).map((c) => (
          <button key={c.id} className="nl-card nl-inset-link flex min-w-0 gap-3 p-3 text-left" onClick={() => onOpen(c.id)}>
            {photos[c.photo_path ?? ''] && <img src={photos[c.photo_path ?? '']} alt="" loading="lazy" className="size-20 shrink-0 rounded-lg object-cover" />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold break-words">{c.name}</span>
              <span className="block text-xs break-words text-muted">{[c.ref, c.series, c.year].filter(Boolean).join(' · ')}</span>
              <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <span className={`badge ${c.status === 'en_coleccion' ? 'badge-accent' : c.status === 'en_venta' ? 'badge-warn' : 'badge-plain'}`}>{statusLabel(c.status)}</span>
                {c.qty !== 1 && <strong>× {c.qty}</strong>}
                {c.price !== null && <span className="tabular-nums">{formatCOP(c.price)}</span>}
              </span>
            </span>
          </button>
        ))}
      </div>
      {found.length === 0 && <Empty>Ningún carrito coincide con esos filtros.</Empty>}
      {found.length > limit && (
        <button className="nl-btn-soft justify-self-center" onClick={() => setLimit(limit + PAGE)}>
          Mostrar más ({found.length - limit})
        </button>
      )}
    </>
  );
}

const TEMPLATE = 'nombre;referencia;serie;año;cantidad;precio;estado;notas\r\nCarrito de ejemplo;ABC12;Mainline;2024;1;12000;En colección;Borra esta fila\r\n';

function Import({ cars, onClose }: { cars: Car[]; onClose: () => void }) {
  const [result, setResult] = useState<ImportResult | null>(null);
  const { run, pending } = useRun();

  async function read(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return setResult(null);
    if (file.size > 3_000_000) return setResult({ cars: [], duplicates: 0, errors: ['El archivo pesa demasiado. Quita las fotos y guárdalo como CSV.'] });
    const bytes = await file.arrayBuffer();
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder('windows-1252').decode(bytes); // Así guarda Excel los CSV en Windows.
    }
    setResult(readCars(text, cars));
  }

  return (
    <div className="grid gap-4 text-sm">
      <p>
        Elige un archivo CSV o JSON. Si tienes la lista en Excel, usa «Guardar como» y elige CSV. Primero verás un resumen; no se guarda nada hasta que confirmes.
      </p>
      <a className="nl-link justify-self-start" href={`data:text/csv;charset=utf-8,${encodeURIComponent('\uFEFF' + TEMPLATE)}`} download="plantilla-hot-wheels.csv">
        <Download size={15} aria-hidden /> Descargar plantilla
      </a>
      <label className="nl-label">
        Archivo
        <input type="file" accept=".csv,.json,.txt,text/csv,application/json" className="nl-input" onChange={read} />
      </label>
      {result && (
        <div className="grid gap-3" role="status">
          <ul className="nl-inset grid gap-1">
            <li>
              <strong>{result.cars.length}</strong> listos para importar
            </li>
            <li>
              <strong>{result.duplicates}</strong> repetidos que se omiten (mismo nombre y referencia)
            </li>
            <li className={result.errors.length ? 'text-danger' : ''}>
              <strong>{result.errors.length}</strong> con errores
            </li>
          </ul>
          {result.errors.length > 0 && (
            <ul className="grid max-h-40 gap-1 overflow-y-auto text-danger">
              {result.errors.slice(0, 50).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {result.cars.length > 0 && (
            <>
              <p className="text-muted">
                Por ejemplo:{' '}
                {result.cars
                  .slice(0, 3)
                  .map((c) => [c.name, c.ref, c.year, c.price !== null && formatCOP(c.price)].filter(Boolean).join(', '))
                  .join(' / ')}
              </p>
              <button className="nl-btn-primary" disabled={pending} onClick={async () => (await run(() => importCars(result.cars))) && onClose()}>
                {pending ? 'Importando…' : `Importar ${result.cars.length}${result.errors.length ? ' y omitir los errores' : ''}`}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
