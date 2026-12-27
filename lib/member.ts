import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { MODULES, type ModuleId, type Person } from './modules';
import { preferencesFromRow, type Preferences } from './preferences';
import { createClient } from './supabase/server';

export type Member = { id: string; person: Person; name: string; preferences: Preferences };

/** Quién está usando la app; null si la cuenta no está vinculada en `members`. */
export const getMember = cache(async (): Promise<Member | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');

  const id = auth.user.id;
  const [member, preferences] = await Promise.all([
    supabase.from('members').select('name, role').eq('id', id).maybeSingle(),
    supabase.from('preferences').select('theme, custom_color, anim, motif, module_order').eq('user_id', id).maybeSingle(),
  ]);
  const error = member.error ?? preferences.error;
  if (error) throw new Error(`No se pudieron leer los datos de la cuenta: ${error.code} ${error.message}`);

  if (!member.data) return null;
  const person = member.data.role as Person; // La tabla solo admite 'mariana' o 'felipe'.
  return {
    id,
    person,
    name: member.data.name as string,
    preferences: preferencesFromRow(preferences.data, person),
  };
});

/** Para cada página de módulo: un módulo privado responde 404 a quien no es su dueño. */
export async function requireModule(id: ModuleId) {
  const member = await getMember();
  const mod = MODULES.find((m) => m.id === id);
  if (!member || !mod || (mod.owner !== null && mod.owner !== member.person)) notFound();
  return { member, mod };
}
