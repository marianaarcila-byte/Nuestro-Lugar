'use client';

import { useActionState } from 'react';
import { login } from '@/app/actions';

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="grid gap-4">
      <label className="nl-label">
        Correo
        <input className="nl-input" name="email" type="email" autoComplete="username" required defaultValue={state?.email} key={state?.email} />
      </label>
      <label className="nl-label">
        Contraseña
        <input className="nl-input" name="password" type="password" autoComplete="current-password" required />
      </label>
      {state && (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}
      <button className="nl-btn-primary w-full" disabled={pending}>
        {pending ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}
