import type { ReactNode } from 'react';
import { logout } from '@/app/actions';
import { Shell } from '@/components/shell';
import { getMember } from '@/lib/member';
import { orderedModules } from '@/lib/modules';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const member = await getMember();

  if (!member) {
    return (
      <main className="centered">
        <div className="login">
          <h1>Tu cuenta aún no está vinculada</h1>
          <p className="muted">
            Entraste bien, pero no encontramos tu usuario en la tabla <code>members</code> de Supabase. Revisa que tu fila
            tenga en <code>id</code> el mismo ID de tu cuenta de Authentication.
          </p>
          <form action={logout}>
            <button className="button">Cerrar sesión</button>
          </form>
        </div>
      </main>
    );
  }

  const { name, person, preferences } = member;
  return (
    <div
      data-theme={preferences.theme}
      data-motif={preferences.motif}
      data-animations={preferences.animations ? 'on' : 'off'}
    >
      <Shell name={name} modules={orderedModules(person, preferences.menuOrder)}>
        {children}
      </Shell>
    </div>
  );
}
