import { requireModule } from '@/lib/member';
import type { ModuleId } from '@/lib/modules';
import { MODULE_ICONS } from './icons';

export async function ModulePlaceholder({ id }: { id: ModuleId }) {
  const { mod } = await requireModule(id);
  const Icon = MODULE_ICONS[id];
  return (
    <>
      <h1>{mod.name}</h1>
      <p className="muted">{mod.description}</p>
      <div className="empty">
        <Icon size={32} aria-hidden />
        <p>Este módulo todavía no está activo. Aún no se puede guardar nada aquí.</p>
      </div>
    </>
  );
}
