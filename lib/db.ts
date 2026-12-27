import 'server-only';
import type { Member } from './member';
import { createClient } from './supabase/server';
import type { Person } from './types';

type Result = { data: unknown; error: { code: string; message: string } | null };

export function rows<T>(result: Result): T[] {
  if (result.error) throw new Error(`Supabase: ${result.error.code} ${result.error.message}`);
  return (result.data ?? []) as T[];
}

/** Supabase entrega máximo 1.000 filas por consulta: trae todas las páginas. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<Result>): Promise<T[]> {
  const all: T[] = [];
  for (;;) {
    const batch = rows<T>(await page(all.length, all.length + 999));
    all.push(...batch);
    if (batch.length < 1000) return all;
  }
}

/** Las dos personas, siempre en el mismo orden (Mariana, Felipe). */
export async function getPeople(): Promise<Person[]> {
  const supabase = await createClient();
  return rows<Person>(await supabase.from('members').select('id, name').order('role', { ascending: false }));
}

/** Enlaces temporales (1 hora) para las fotos del bucket privado. */
export async function signPhotos(items: { photo_path: string | null }[]): Promise<Record<string, string>> {
  const paths = items.flatMap((i) => i.photo_path ?? []);
  if (paths.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from('photos').createSignedUrls(paths, 3600);
  return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}

/** Lo que toda vista necesita saber de quién la usa. */
export type Viewer = { me: string; people: Person[]; today: string };
export async function getViewer(member: Member, today: string): Promise<Viewer> {
  return { me: member.id, people: await getPeople(), today };
}
