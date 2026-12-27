import { Lock } from 'lucide-react';
import { requireModule } from '@/lib/member';
import type { ModuleId } from '@/lib/modules';
import { MODULE_ICONS } from './icons';

export async function ModulePlaceholder({ id }: { id: ModuleId }) {
  const { member, mod } = await requireModule(id);
  const Icon = MODULE_ICONS[id];
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{mod.name}</h1>
        <p className="mt-1 text-sm text-muted">{mod.description}</p>
        {mod.owner && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-accent-strong">
            <Lock size={14} aria-hidden /> Espacio privado de {member.name}
          </p>
        )}
      </div>
      <div className="nl-card flex items-center gap-4 p-5 sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
          <Icon size={20} aria-hidden />
        </span>
        <p className="text-sm">Este módulo todavía no está activo. Aún no se puede guardar nada aquí.</p>
      </div>
    </div>
  );
}
