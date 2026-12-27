'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { MESSAGE_MAX } from '@/lib/format';
import { getMember } from '@/lib/member';
import { parsePreferences, preferencesToRow } from '@/lib/preferences';
import { createClient } from '@/lib/supabase/server';

export type LoginState = { error: string; email: string } | null;

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const messages: Record<string, string> = {
      invalid_credentials: 'El correo o la contraseña no coinciden. Revísalos e intenta otra vez.',
      email_not_confirmed: 'Falta confirmar este correo en Supabase (Authentication → Users).',
      over_request_rate_limit: 'Hubo demasiados intentos. Espera unos minutos y vuelve a probar.',
    };
    return {
      email,
      error: messages[error.code ?? ''] ?? 'No pudimos conectar con el servidor. Intenta de nuevo en un momento.',
    };
  }
  revalidatePath('/', 'layout');
  redirect('/');
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function savePreferences(input: unknown): Promise<{ ok: boolean }> {
  const member = await getMember();
  if (!member) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from('preferences')
    .upsert({ user_id: member.id, ...preferencesToRow(parsePreferences(input, member.person)) });
  if (error) return { ok: false };
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** El autor lo pone la base de datos (auth.uid()), nunca el navegador. */
export async function sendMessage(text: string, replyTo: string | null): Promise<{ ok: boolean }> {
  const body = String(text).trim();
  if (!body || body.length > MESSAGE_MAX) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from('messages').insert({ body, reply_to: replyTo });
  if (error) return { ok: false };
  revalidatePath('/');
  return { ok: true };
}
