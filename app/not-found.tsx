import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="centered">
      <div className="nl-card login">
        <h1 className="text-2xl font-bold tracking-tight">Esta página no existe</h1>
        <p className="text-sm text-muted">Puede que el enlace haya cambiado.</p>
        <Link href="/" className="nl-btn-primary">
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
