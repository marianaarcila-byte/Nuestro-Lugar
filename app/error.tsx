'use client';

/** También cubre un fallo al leer `members` en el layout de la app. */
export default function ErrorPage() {
  return (
    <main className="centered">
      <div className="nl-card login">
        <h1 className="text-2xl font-bold tracking-tight">Algo no cargó bien</h1>
        <p className="text-sm text-muted">No pudimos traer tus datos. Revisa tu conexión y vuelve a intentarlo.</p>
        <button className="nl-btn-primary" onClick={() => window.location.reload()}>
          Volver a cargar
        </button>
      </div>
    </main>
  );
}
