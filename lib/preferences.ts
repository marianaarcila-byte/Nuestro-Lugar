import { MODULES, type ModuleId, type Person } from './modules';

/** Los `id` son los valores que se guardan en la tabla `preferences`. */
export const THEMES = [
  { id: 'azul', name: 'Azul sereno', accent: '#5e81ac', soft: '#edf3f8', strong: '#436287' },
  { id: 'lavanda', name: 'Lavanda', accent: '#7c6fa0', soft: '#f2eff7', strong: '#5d5080' },
  { id: 'rosa', name: 'Rosa suave', accent: '#b87c8c', soft: '#f8eff2', strong: '#945d6c' },
  { id: 'verde', name: 'Verde salvia', accent: '#5f8a73', soft: '#eef5f1', strong: '#456b57' },
  { id: 'neutro', name: 'Neutro cálido', accent: '#6f655c', soft: '#f2efec', strong: '#524941' },
] as const;

export const ANIMATIONS = [
  { id: 'minimalista', name: 'Minimalista' },
  { id: 'suave', name: 'Suave' },
  { id: 'dinamico', name: 'Dinámico' },
  { id: 'ninguna', name: 'Sin animaciones' },
] as const;

export const MOTIFS = [
  { id: 'none', name: 'Ninguno' },
  { id: 'estrellas', name: 'Estrellas' },
  { id: 'destellos', name: 'Destellos' },
  { id: 'flores', name: 'Flores' },
  { id: 'geometricas', name: 'Formas geométricas' },
] as const;

export type Preferences = {
  theme: (typeof THEMES)[number]['id'] | 'personalizado';
  customColor: string;
  anim: (typeof ANIMATIONS)[number]['id'];
  motif: (typeof MOTIFS)[number]['id'];
  menuOrder: ModuleId[];
};

const DEFAULTS: Record<Person, Pick<Preferences, 'theme' | 'customColor' | 'motif'>> = {
  mariana: { theme: 'rosa', customColor: '#b87c8c', motif: 'flores' },
  felipe: { theme: 'azul', customColor: '#5e81ac', motif: 'geometricas' },
};

/** Convierte cualquier valor en preferencias válidas; lo desconocido vuelve al valor inicial de la persona. */
export function parsePreferences(input: unknown, person: Person): Preferences {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const order: unknown[] = Array.isArray(raw.menuOrder) ? raw.menuOrder : [];
  const initial = DEFAULTS[person];
  return {
    theme: raw.theme === 'personalizado' ? raw.theme : (THEMES.find((t) => t.id === raw.theme)?.id ?? initial.theme),
    customColor:
      typeof raw.customColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.customColor)
        ? raw.customColor
        : initial.customColor,
    anim: ANIMATIONS.find((a) => a.id === raw.anim)?.id ?? 'suave',
    motif: MOTIFS.find((m) => m.id === raw.motif)?.id ?? initial.motif,
    menuOrder: MODULES.map((m) => m.id)
      .filter((id) => order.includes(id))
      .sort((a, b) => order.indexOf(a) - order.indexOf(b)),
  };
}

/** Fila de la tabla `preferences`. */
export function preferencesFromRow(row: Record<string, unknown> | null, person: Person): Preferences {
  return parsePreferences(row && { ...row, customColor: row.custom_color, menuOrder: row.module_order }, person);
}

export function preferencesToRow(p: Preferences) {
  return { theme: p.theme, custom_color: p.customColor, anim: p.anim, motif: p.motif, module_order: p.menuOrder };
}

/** Colores del tema como variables CSS. */
export function themeColors(p: Preferences) {
  const preset = THEMES.find((t) => t.id === p.theme);
  if (preset) return { accent: preset.accent, soft: preset.soft, strong: preset.strong };
  const rgb = [1, 3, 5].map((i) => parseInt(p.customColor.slice(i, i + 2), 16));
  const hex = (values: number[]) => `#${values.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  // Oscurece el color elegido hasta que se distinga: poco para iconos, más para textos y botones.
  const darken = (max: number) => {
    let color = rgb;
    while (luminance(color) > max) color = color.map((v) => v * 0.92);
    return hex(color);
  };
  return { accent: darken(0.3), soft: hex(rgb.map((v) => 255 - (255 - v) * 0.12)), strong: darken(0.13) };
}

function luminance(rgb: number[]) {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
