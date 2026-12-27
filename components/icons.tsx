import { CalendarDays, Car, Heart, ListChecks, Moon, Sprout, Sunset, TreeDeciduous, Wallet, Waves, type LucideIcon } from 'lucide-react';
import type { ModuleId } from '@/lib/modules';
import type { Preferences } from '@/lib/preferences';

export const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  finanzas: Wallet,
  tareas: ListChecks,
  hitos: Heart,
  calendario: CalendarDays,
  habitos: Sprout,
  'hot-wheels': Car,
};

export const MOTIF_ICONS: Record<Preferences['motif'], LucideIcon> = {
  jardin: TreeDeciduous,
  atardecer: Sunset,
  mar: Waves,
  noche: Moon,
  carretera: Car,
};
