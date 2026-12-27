/** Fechas en hora de Colombia, sin importar dónde corra el servidor. */
const timeZone = 'America/Bogota';

export const MESSAGE_MAX = 2000;

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const formatCOP = (amount: number) => cop.format(amount);

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

/** Para columnas `date` (AAAA-MM-DD), que no tienen hora ni zona. */
export const formatDay = (day: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(day));

/** Hoy como AAAA-MM-DD. */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

export function daysSince(day: string | undefined) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const days = Math.floor((Date.parse(today()) - Date.parse(day)) / 86_400_000);
  return days >= 0 ? days : null;
}
