import { Calendar, Heart, House, ListChecks, Car, Sprout, Target, Wallet, type LucideIcon } from 'lucide-react';
import type { ModuleId } from '@/lib/modules';

export const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  finanzas: Wallet,
  tareas: ListChecks,
  hitos: Heart,
  calendario: Calendar,
  metas: Target,
  habitos: Sprout,
  'hot-wheels': Car,
};

export function Logo() {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-white">
      <House size={17} aria-hidden />
    </span>
  );
}
