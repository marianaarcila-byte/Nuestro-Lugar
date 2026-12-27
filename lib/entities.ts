import { isoToLocal, localToIso, parseMoney } from './format';

/**
 * Qué se puede crear y editar, y con qué campos. Lo usan el formulario, la ventana
 * de detalle y el servidor, que valida con estas mismas reglas. Los permisos son de RLS.
 */
type Choice = readonly [value: string, label: string];
export type Field = {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'money' | 'int' | 'date' | 'datetime' | 'select' | 'member' | 'private' | 'photo' | 'hidden';
  required?: boolean;
  options?: readonly Choice[];
  /** Valor inicial. `today` y `me` se resuelven al abrir el formulario. */
  initial?: string;
  /** Texto para «sin valor» en `member`. */
  empty?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  /** Carpeta de la foto: visible para ambos o solo para quien la sube. */
  folder?: 'shared' | 'mine';
};
type Entity = { create: string; edit: string; path: string; fields: readonly Field[]; check?: (row: Values) => string | null };
export type Values = Record<string, string | number | null>;

const same = (...values: string[]): Choice[] => values.map((v) => [v, v]);
const notes: Field = { name: 'notes', label: 'Notas', type: 'textarea' };
const priority: Field = { name: 'priority', label: 'Prioridad', type: 'select', options: same('Alta', 'Media', 'Baja'), initial: 'Media' };

export const CATEGORIES = ['Arriendo', 'Mercado', 'Servicios', 'Hogar', 'Transporte', 'Salidas', 'Mascotas', 'Salud', 'Regalos', 'Viajes', 'Otros'];
export const CAR_STATUS = { en_coleccion: 'En colección', en_venta: 'Disponible para venta', vendido: 'Vendido', intercambiado: 'Intercambiado' } as const;

export const ENTITIES = {
  tasks: {
    create: 'Nueva tarea', edit: 'Editar tarea', path: '/tareas',
    fields: [
      { name: 'title', label: 'Tarea', type: 'text', required: true, placeholder: 'Regar las plantas' },
      { name: 'frequency', label: 'Frecuencia', type: 'select', options: same('Una vez', 'Diaria', 'Semanal', 'Mensual'), initial: 'Semanal' },
      { name: 'assignee_id', label: 'Responsable', type: 'member', empty: 'Ambos' },
      { name: 'due', label: 'Próxima fecha', type: 'date' },
      notes,
    ],
  },
  shopping_items: {
    create: 'Agregar a la lista de compras', edit: 'Editar producto', path: '/tareas',
    fields: [
      { name: 'name', label: 'Producto', type: 'text', required: true, placeholder: 'Café en grano' },
      { name: 'qty', label: 'Cantidad', type: 'text', placeholder: '500 g' },
      { name: 'category', label: 'Categoría', type: 'select', options: same('Mercado', 'Aseo', 'Mascotas', 'Farmacia', 'Hogar', 'Otros'), initial: 'Mercado' },
      priority, notes,
    ],
  },
  services: {
    create: 'Nuevo servicio o mantenimiento', edit: 'Editar servicio', path: '/tareas',
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Internet' },
      { name: 'kind', label: 'Tipo', type: 'select', options: same('Servicio', 'Mantenimiento'), initial: 'Servicio' },
      { name: 'amount', label: 'Valor', type: 'money' },
      { name: 'due', label: 'Vence', type: 'date' },
      { name: 'assignee_id', label: 'Responsable', type: 'member', empty: 'Ambos' },
      notes,
    ],
  },
  incomes: {
    create: 'Registrar ingreso', edit: 'Editar ingreso', path: '/finanzas',
    fields: [
      { name: 'member_id', label: 'De quién', type: 'member', required: true, initial: 'me' },
      { name: 'amount', label: 'Valor', type: 'money', required: true, min: 1 },
      { name: 'received_on', label: 'Fecha', type: 'date', required: true, initial: 'today' },
      { ...notes, label: 'Concepto o notas' },
    ],
  },
  budgets: {
    create: 'Nuevo presupuesto', edit: 'Editar presupuesto', path: '/finanzas',
    fields: [
      { name: 'category', label: 'Categoría', type: 'select', required: true, options: same(...CATEGORIES), initial: 'Mercado' },
      { name: 'amount', label: 'Tope del mes', type: 'money', required: true, min: 1 },
      { name: 'month', label: 'Mes', type: 'hidden', required: true },
    ],
  },
  debts: {
    create: 'Registrar deuda', edit: 'Editar deuda', path: '/finanzas',
    fields: [
      { name: 'reason', label: 'Motivo', type: 'text', required: true, placeholder: 'Mitad del teclado' },
      { name: 'debtor_id', label: 'Quién debe', type: 'member', required: true, initial: 'me' },
      { name: 'creditor_id', label: 'A quién', type: 'member', required: true, initial: 'partner' },
      { name: 'amount', label: 'Valor', type: 'money', required: true, min: 1 },
    ],
    check: (row) => (row.debtor_id === row.creditor_id ? 'Quien debe y a quién le debe tienen que ser personas distintas.' : null),
  },
  debt_payments: {
    create: 'Registrar abono', edit: 'Editar abono', path: '/finanzas',
    fields: [
      { name: 'amount', label: 'Valor del abono', type: 'money', required: true, min: 1 },
      { name: 'paid_on', label: 'Fecha', type: 'date', required: true, initial: 'today' },
      { name: 'debt_id', label: 'Deuda', type: 'hidden', required: true },
    ],
  },
  reasons: {
    create: 'Nueva razón', edit: 'Editar razón', path: '/hitos',
    fields: [{ name: 'body', label: 'Una razón por la que te quiero', type: 'textarea', required: true }],
  },
  questions: {
    create: 'Nueva pregunta', edit: 'Editar pregunta', path: '/hitos',
    fields: [{ name: 'body', label: 'Pregunta para conversar', type: 'textarea', required: true }],
  },
  moments: {
    create: 'Nuevo momento', edit: 'Editar momento', path: '/hitos',
    fields: [
      { name: 'title', label: 'Título', type: 'text', required: true },
      { name: 'kind', label: 'Tipo', type: 'select', options: [['recuerdo', 'Recuerdo'], ['fecha_especial', 'Fecha especial']], initial: 'recuerdo', required: true },
      { name: 'happened_on', label: 'Fecha', type: 'date', required: true, initial: 'today' },
      { name: 'photo_path', label: 'Foto', type: 'photo', folder: 'shared' },
      { ...notes, label: 'Qué pasó' },
    ],
  },
  places: {
    create: 'Nueva cita o lugar', edit: 'Editar cita o lugar', path: '/hitos',
    fields: [
      { name: 'title', label: 'Plan', type: 'text', required: true, placeholder: 'Picnic en el parque' },
      { name: 'kind', label: 'Tipo', type: 'select', options: same('Restaurante', 'Aire libre', 'Viaje', 'En casa', 'Otro'), initial: 'Restaurante' },
      { name: 'budget', label: 'Presupuesto', type: 'money' },
      { name: 'location', label: 'Dirección o lugar', type: 'text' },
      notes,
    ],
  },
  media: {
    create: 'Agregar película o serie', edit: 'Editar película o serie', path: '/hitos',
    fields: [
      { name: 'title', label: 'Título', type: 'text', required: true },
      { name: 'kind', label: 'Tipo', type: 'select', options: same('Película', 'Serie', 'Documental'), initial: 'Película' },
      { name: 'platform', label: 'Dónde verla', type: 'text', placeholder: 'Netflix, cine…' },
      { name: 'status', label: 'Estado', type: 'select', options: same('Por ver', 'Viendo', 'Terminada'), initial: 'Por ver' },
    ],
  },
  goals: {
    create: 'Nueva meta', edit: 'Editar meta', path: '/metas',
    fields: [
      { name: 'title', label: 'Meta', type: 'text', required: true, placeholder: 'Viaje al Eje Cafetero' },
      { name: 'target', label: 'Valor objetivo', type: 'money', required: true, min: 1 },
      { name: 'category', label: 'Categoría', type: 'select', options: same('Viajes', 'Ahorros', 'Hogar', 'Estudio', 'Otros'), initial: 'Ahorros' },
      { name: 'owner_id', label: 'De quién es', type: 'member', empty: 'Ambos' },
      { name: 'private_to', label: 'Quién la ve', type: 'private' },
      notes,
    ],
  },
  goal_entries: {
    create: 'Registrar aporte', edit: 'Editar aporte', path: '/metas',
    fields: [
      { name: 'amount', label: 'Valor del aporte', type: 'money', required: true, min: 1 },
      { name: 'goal_id', label: 'Meta', type: 'hidden', required: true },
    ],
  },
  habits: {
    create: 'Nuevo hábito', edit: 'Editar hábito', path: '/habitos',
    fields: [
      { name: 'name', label: 'Hábito', type: 'text', required: true, placeholder: 'Caminar 30 minutos' },
      { name: 'frequency', label: 'Frecuencia', type: 'select', options: same('Diaria', '5 veces por semana', '3 veces por semana', 'Semanal'), initial: 'Diaria' },
      notes,
    ],
  },
  hw_items: {
    create: 'Agregar carrito', edit: 'Editar carrito', path: '/hot-wheels',
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true },
      { name: 'ref', label: 'Referencia', type: 'text' },
      { name: 'series', label: 'Serie', type: 'text' },
      { name: 'year', label: 'Año', type: 'int', min: 1968, max: 2100 },
      { name: 'qty', label: 'Cantidad', type: 'int', required: true, min: 0, max: 9999, initial: '1' },
      { name: 'price', label: 'Precio de compra', type: 'money' },
      { name: 'status', label: 'Estado', type: 'select', required: true, options: Object.entries(CAR_STATUS), initial: 'en_coleccion' },
      { name: 'photo_path', label: 'Foto', type: 'photo', folder: 'mine' },
      notes,
    ],
  },
  hw_sales: {
    create: 'Registrar venta', edit: 'Editar venta', path: '/hot-wheels',
    fields: [
      { name: 'price', label: 'Precio de venta', type: 'money', required: true },
      { name: 'sold_on', label: 'Fecha', type: 'date', required: true, initial: 'today' },
      { name: 'buyer', label: 'Comprador', type: 'text' },
      { name: 'item_id', label: 'Carrito', type: 'hidden' },
    ],
  },
  hw_hunt: {
    create: 'Agregar a la cacería', edit: 'Editar búsqueda', path: '/hot-wheels',
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true },
      { name: 'ref', label: 'Referencia', type: 'text' },
      { name: 'max_price', label: 'Precio máximo', type: 'money' },
      priority, notes,
    ],
  },
  businesses: {
    create: 'Nuevo negocio', edit: 'Editar negocio', path: '/hot-wheels',
    fields: [
      { name: 'title', label: 'Título', type: 'text', required: true },
      { name: 'kind', label: 'Tipo', type: 'select', options: same('Posible compra', 'Posible venta', 'Idea de negocio'), initial: 'Posible compra' },
      { name: 'cost', label: 'Costo', type: 'money' },
      { name: 'est_sale', label: 'Venta estimada', type: 'money' },
      notes,
    ],
  },
  events: {
    create: 'Nuevo evento', edit: 'Editar evento', path: '/calendario',
    fields: [
      { name: 'title', label: 'Evento', type: 'text', required: true },
      { name: 'starts_at', label: 'Empieza', type: 'datetime', required: true },
      { name: 'ends_at', label: 'Termina', type: 'datetime' },
      { name: 'private_to', label: 'Quién lo ve', type: 'private' },
      { ...notes, label: 'Lugar o notas' },
    ],
    check: (row) => (row.ends_at && row.starts_at && row.ends_at < row.starts_at ? 'El evento no puede terminar antes de empezar.' : null),
  },
} as const satisfies Record<string, Entity>;

export type EntityName = keyof typeof ENTITIES;
export const entity = (name: EntityName): Entity => ENTITIES[name];
export const isEntityName = (name: unknown): name is EntityName => typeof name === 'string' && Object.hasOwn(ENTITIES, name);

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PHOTO = /^(shared|[0-9a-f-]{36})\/[0-9a-f-]{36}\.jpg$/;

/** Convierte lo escrito en el formulario en valores para la base, o explica qué corregir. */
export function parseValues(name: EntityName, input: Record<string, unknown>, me: string): { values: Values } | { error: string } {
  const values: Values = {};
  for (const field of entity(name).fields) {
    const raw = typeof input[field.name] === 'string' ? (input[field.name] as string).trim() : '';
    if (!raw) {
      if (field.required) return { error: `Falta completar «${field.label}».` };
      values[field.name] = null;
      continue;
    }
    const value = parseField(field, raw, me);
    if (value === undefined) return { error: `Revisa «${field.label}»: ese valor no es válido.` };
    values[field.name] = value;
  }
  const error = entity(name).check?.(values);
  return error ? { error } : { values };
}

function parseField(field: Field, raw: string, me: string): string | number | null | undefined {
  switch (field.type) {
    case 'text':
      return raw.length <= 200 ? raw : undefined;
    case 'textarea':
      return raw.length <= 5000 ? raw : undefined;
    case 'money':
    case 'int': {
      const value = field.type === 'money' ? parseMoney(raw) : /^\d{1,6}$/.test(raw) ? Number(raw) : null;
      return value === null || value < (field.min ?? 0) || value > (field.max ?? 1e12) ? undefined : value;
    }
    case 'date':
      return DAY.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : undefined;
    case 'datetime':
      return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? localToIso(raw) : undefined;
    case 'select':
      return field.options?.some(([v]) => v === raw) ? raw : undefined;
    case 'member':
      return UUID.test(raw) ? raw : undefined;
    case 'private':
      return raw === 'yes' ? me : null;
    case 'photo':
      return PHOTO.test(raw) && raw.startsWith(field.folder === 'mine' ? `${me}/` : 'shared/') ? raw : undefined;
    case 'hidden':
      return UUID.test(raw) || DAY.test(raw) ? raw : undefined;
  }
}

/** Valor guardado → texto del campo al editar. */
export function toInput(field: Field, value: unknown): string {
  if (field.type === 'private') return value ? 'yes' : '';
  if (value === null || value === undefined) return '';
  return field.type === 'datetime' ? isoToLocal(String(value)) : String(value);
}
