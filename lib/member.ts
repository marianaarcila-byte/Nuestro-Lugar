import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { MODULES, type ModuleId, type Person } from './modules';
import { parsePreferences, type Preferences } from './preferences';
import { createClient } from './supabase/server';

export type Member = { person: Person; name: string; preferences: Preferences };
type Row = Record<string, unknown>;

const NAMES: Record<Person, string> = { mariana: 'Mariana', felipe: 'Felipe' };

/**
 * Busca la fila de `members` de esta cuenta. Acepta los nombres de columna más
 * comunes para el vínculo y el nombre; si nada coincide devuelve null y no se
 * da acceso.
 */
function identify(rows: Row[], user: User): Person | null {
  const row =
    rows.find((r) => [r.user_id, r.auth_user_id, r.auth_id, r.id].includes(user.id)) ??
    rows.find((r) => typeof r.email === 'string' && r.email.toLowerCase() === user.email?.toLowerCase());
  if (!row) return null;

  for (const value of [row.slug, row.key, row.display_name, row.name, row.nombre, row.full_name]) {
    const first = typeof value === 'string' ? value.trim().toLowerCase().split(/\s+/)[0] : '';
    if (first === 'mariana' || first === 'felipe') return first;
  }
  return null;
}

/** Quién está usando la app; null si la cuenta no está vinculada en `members`. */
export const getMember = cache(async (): Promise<Member | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');

  const { data, error } = await supabase.from('members').select('*');
  if (error) throw new Error(`No se pudo leer members: ${error.code} ${error.message}`);

  const person = identify((data ?? []) as Row[], auth.user);
  if (!person) return null;
  // Las preferencias son solo visuales: los permisos dependen de `members` y de RLS.
  return { person, name: NAMES[person], preferences: parsePreferences(auth.user.user_metadata.preferences) };
});

/** Para cada página de módulo: un módulo privado responde 404 a quien no es su dueño. */
export async function requireModule(id: ModuleId) {
  const member = await getMember();
  const mod = MODULES.find((m) => m.id === id);
  if (!member || !mod || (mod.owner !== null && mod.owner !== member.person)) notFound();
  return { member, mod };
}
