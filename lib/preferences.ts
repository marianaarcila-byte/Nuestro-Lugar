import { MODULES, type ModuleId } from './modules';

export const THEMES = [
  { id: 'sistema', name: 'Automático' },
  { id: 'claro', name: 'Claro' },
  { id: 'oscuro', name: 'Oscuro' },
] as const;

export const MOTIFS = [
  { id: 'jardin', name: 'Jardín' },
  { id: 'atardecer', name: 'Atardecer' },
  { id: 'mar', name: 'Mar' },
  { id: 'noche', name: 'Noche' },
  { id: 'carretera', name: 'Carretera' },
] as const;

export type Preferences = {
  theme: (typeof THEMES)[number]['id'];
  motif: (typeof MOTIFS)[number]['id'];
  animations: boolean;
  menuOrder: ModuleId[];
};

/** Convierte cualquier valor en preferencias válidas; lo desconocido vuelve al valor inicial. */
export function parsePreferences(input: unknown): Preferences {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const order: unknown[] = Array.isArray(raw.menuOrder) ? raw.menuOrder : [];
  return {
    theme: THEMES.find((t) => t.id === raw.theme)?.id ?? 'sistema',
    motif: MOTIFS.find((m) => m.id === raw.motif)?.id ?? 'jardin',
    animations: raw.animations !== false,
    menuOrder: MODULES.map((m) => m.id)
      .filter((id) => order.includes(id))
      .sort((a, b) => order.indexOf(a) - order.indexOf(b)),
  };
}

/** Fila de la tabla `preferences`. */
export function preferencesFromRow(row: Record<string, unknown> | null): Preferences {
  return parsePreferences({
    theme: row?.theme,
    motif: row?.motif,
    animations: row?.anim !== 'ninguna',
    menuOrder: row?.module_order,
  });
}

export function preferencesToRow(p: Preferences) {
  return { theme: p.theme, motif: p.motif, anim: p.animations ? 'suave' : 'ninguna', module_order: p.menuOrder };
}
