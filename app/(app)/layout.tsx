import type { CSSProperties, ReactNode } from 'react';
import { logout } from '@/app/actions';
import { Shell } from '@/components/shell';
import { getMember } from '@/lib/member';
import { orderedModules } from '@/lib/modules';
import { themeColors } from '@/lib/preferences';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const member = await getMember();

  if (!member) {
    return (
      <main className="centered">
        <div className="nl-card login">
          <h1 className="text-2xl font-bold tracking-tight">Tu cuenta aún no está vinculada</h1>
          <p className="text-sm text-muted">
            Entraste bien, pero no encontramos tu usuario en la tabla <code>members</code> de Supabase. Revisa que tu fila
            tenga en <code>id</code> el mismo ID de tu cuenta de Authentication.
          </p>
          <form action={logout}>
            <button className="nl-btn-primary">Cerrar sesión</button>
          </form>
        </div>
      </main>
    );
  }

  const { name, person, preferences } = member;
  const colors = themeColors(preferences);
  const style = { '--accent': colors.accent, '--accent-soft': colors.soft, '--accent-strong': colors.strong };
  return (
    <div className="app" data-anim={preferences.anim} data-motif={preferences.motif} style={style as CSSProperties}>
      <Shell name={name} modules={orderedModules(person, preferences.menuOrder)}>
        {children}
      </Shell>
    </div>
  );
}
