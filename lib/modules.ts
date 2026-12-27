export type Person = 'mariana' | 'felipe';

export const MODULES = [
  { id: 'finanzas', name: 'Finanzas', description: 'Gastos, ingresos, presupuesto y resumen de cada mes.', owner: null },
  { id: 'tareas', name: 'Hogar', description: 'Qué hay que hacer en casa, quién lo hace y para cuándo.', owner: null },
  { id: 'hitos', name: 'Relación', description: 'Fechas especiales, recuerdos y línea de tiempo.', owner: null },
  { id: 'calendario', name: 'Agenda', description: 'Los planes de los dos, con el Google Calendar de cada uno.', owner: null },
  { id: 'metas', name: 'Metas y sueños', description: 'Lo que quieren lograr y cuánto llevan ahorrado.', owner: null },
  { id: 'habitos', name: 'Mis hábitos', description: 'Seguimiento diario y semanal, con rachas.', owner: 'mariana' },
  { id: 'hot-wheels', name: 'Hot Wheels y negocios', description: 'Catálogo de la colección, con búsqueda, filtros e importación.', owner: 'felipe' },
] as const satisfies readonly { id: string; name: string; description: string; owner: Person | null }[];

export type Module = (typeof MODULES)[number];
export type ModuleId = Module['id'];

export function visibleModules(person: Person): Module[] {
  return MODULES.filter((m) => m.owner === null || m.owner === person);
}

/** Aplica el orden guardado; lo que falte (módulos nuevos) queda al final. */
export function orderedModules(person: Person, order: readonly string[]): Module[] {
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length : i;
  };
  return visibleModules(person).sort((a, b) => rank(a.id) - rank(b.id));
}
