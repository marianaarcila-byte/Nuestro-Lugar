/** Fechas en hora de Colombia, sin importar dónde corra el servidor. */
const timeZone = 'America/Bogota';

export const MESSAGE_MAX = 2000;

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const formatCOP = (amount: number) => cop.format(amount);

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

/** Para columnas `date` (AAAA-MM-DD), que no tienen hora ni zona. */
export const formatDay = (day: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(day));

/** «diciembre de 2026» a partir de AAAA-MM. */
export const formatMonth = (month: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month}-01`));

/** Día AAAA-MM-DD en Colombia de un instante. */
export const dayOf = (at: Date | string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(at));
export const today = () => dayOf(new Date());

export function addDays(day: string, days: number) {
  return new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Suma meses a AAAA-MM. */
export function addMonths(month: string, months: number) {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 7);
}

/** Mismo día del mes siguiente, o el último si ese mes es más corto. */
export function nextMonthDay(day: string) {
  const month = addMonths(day.slice(0, 7), 1);
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const same = `${month}-${day.slice(8)}`;
  return same < last ? same : last;
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function daysSince(day: string | undefined) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const days = daysBetween(day, today());
  return days >= 0 ? days : null;
}

/** Colombia no cambia de hora: siempre UTC-5. */
export const localToIso = (local: string) => new Date(`${local}:00-05:00`).toISOString();
export const isoToLocal = (iso: string) => new Date(Date.parse(iso) - 5 * 3_600_000).toISOString().slice(0, 16);

/** Pesos sin centavos: acepta «35.000», «$ 35,000» o «35000,00». Devuelve null si no hay un número. */
export function parseMoney(text: string) {
  const clean = text.trim().replace(/[.,]\d{1,2}$/, '');
  if (!/^\s*(cop|\$)?\s*[\d.,\s]+$/i.test(clean)) return null;
  const digits = clean.replace(/\D/g, '');
  const value = Number(digits);
  return digits && Number.isSafeInteger(value) ? value : null;
}
