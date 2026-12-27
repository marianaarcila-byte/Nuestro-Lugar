import type { Metadata } from 'next';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'Entrar' };

export default function LoginPage() {
  return (
    <main className="centered">
      <div className="login">
        <h1>Nuestro Lugar</h1>
        <p className="muted">Un espacio solo para Mariana y Felipe.</p>
        <LoginForm />
      </div>
    </main>
  );
}
