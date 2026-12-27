import type { Metadata } from 'next';
import { Logo } from '@/components/icons';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'Entrar' };

export default function LoginPage() {
  return (
    <main className="centered app" data-motif="flores">
      <div className="nl-card login">
        <Logo />
        <h1 className="text-2xl font-bold tracking-tight">Nuestro Lugar</h1>
        <p className="text-sm text-muted">Un espacio solo para Mariana y Felipe.</p>
        <LoginForm />
      </div>
    </main>
  );
}
