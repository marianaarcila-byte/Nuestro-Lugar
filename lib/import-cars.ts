import { CAR_STATUS } from './entities';
import { parseMoney } from './format';
import type { Car } from './types';

export type ImportCar = Omit<Car, 'id' | 'photo_path'>;
export type ImportResult = { cars: ImportCar[]; duplicates: number; errors: string[] };
export const IMPORT_MAX = 2000;

const COLUMNS: Record<string, keyof ImportCar> = {
  nombre: 'name', name: 'name', modelo: 'name', carro: 'name',
  ref: 'ref', referencia: 'ref', codigo: 'ref',
  serie: 'series', series: 'series', coleccion: 'series',
  ano: 'year', year: 'year',
  cantidad: 'qty', cant: 'qty', qty: 'qty',
  precio: 'price', price: 'price', costo: 'price', 'precio de compra': 'price',
  estado: 'status', status: 'status',
  notas: 'notes', notes: 'notes', observaciones: 'notes',
};
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[_\s]+/g, ' ').trim().toLowerCase();
const key = (car: { name: string; ref: string | null }) => `${plain(car.name)}|${plain(car.ref ?? '')}`;

/** Lee CSV (coma, punto y coma o tabulador) respetando comillas. */
export function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [';', '\t', ','].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((value) => value.trim()));
}

/** Revisa el archivo completo sin guardar nada. */
export function readCars(text: string, existing: { name: string; ref: string | null }[]): ImportResult {
  let records: Record<string, unknown>[];
  const source = text.replace(/^\uFEFF/, '').trim();
  if (/^[[{]/.test(source)) {
    let data: unknown;
    try {
      data = JSON.parse(source);
    } catch {
      return { cars: [], duplicates: 0, errors: ['El archivo JSON está mal formado.'] };
    }
    if (!Array.isArray(data)) return { cars: [], duplicates: 0, errors: ['El JSON debe ser una lista de carritos.'] };
    records = data.map((r) => (typeof r === 'object' && r !== null ? r : {}));
  } else {
    const [header = [], ...rows] = parseCsv(source);
    records = rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
  }

  const seen = new Set(existing.map(key));
  const result: ImportResult = { cars: [], duplicates: 0, errors: [] };
  if (records.length === 0) result.errors.push('El archivo no tiene filas.');
  if (records.length > IMPORT_MAX) return { ...result, errors: [`El archivo tiene más de ${IMPORT_MAX} filas. Divídelo en partes.`] };

  records.forEach((record, i) => {
    const raw: Partial<Record<keyof ImportCar, string>> = {};
    for (const [column, value] of Object.entries(record)) {
      const field = COLUMNS[plain(column)];
      if (field && value !== null && value !== undefined) raw[field] = String(value).trim();
    }
    const car = checkCar(raw);
    if (typeof car === 'string') result.errors.push(`Carrito ${i + 1}: ${car}`);
    else if (seen.has(key(car))) result.duplicates++;
    else {
      seen.add(key(car));
      result.cars.push(car);
    }
  });
  return result;
}

/** También la usa el servidor: nunca se confía en lo que revisó el navegador. */
export function checkCar(raw: Partial<Record<keyof ImportCar, unknown>>): ImportCar | string {
  const text = (field: keyof ImportCar, max: number) => String(raw[field] ?? '').trim().slice(0, max) || null;
  const name = text('name', 200);
  if (!name) return 'no tiene nombre.';
  const year = text('year', 10);
  if (year && !(/^\d{4}$/.test(year) && +year >= 1968 && +year <= 2100)) return `el año «${year}» no es válido.`;
  const qty = text('qty', 10) ?? '1';
  if (!/^\d{1,4}$/.test(qty)) return `la cantidad «${qty}» no es válida.`;
  const priceText = text('price', 30);
  const price = priceText ? parseMoney(priceText) : null;
  if (priceText && price === null) return `el precio «${priceText}» no es válido.`;
  const statusText = text('status', 40);
  const status = statusText
    ? Object.entries(CAR_STATUS).find(([id, label]) => plain(id) === plain(statusText) || plain(label) === plain(statusText))?.[0]
    : 'en_coleccion';
  if (!status) return `el estado «${statusText}» no es uno de: ${Object.values(CAR_STATUS).join(', ')}.`;
  return { name, ref: text('ref', 200), series: text('series', 200), year: year ? +year : null, qty: +qty, price, status, notes: text('notes', 5000) };
}
