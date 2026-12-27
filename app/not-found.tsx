import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="centered">
      <div className="login">
        <h1>Esta página no existe</h1>
        <p className="muted">Puede que el enlace haya cambiado.</p>
        <Link href="/" className="button">
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
