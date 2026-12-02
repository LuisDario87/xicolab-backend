// Mensajes de carga y error para las páginas que leen de la API
export function Cargando() {
  return (
    <div className="contenedor estado-carga" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      Cargando…
    </div>
  );
}

export function ErrorCarga({ error }) {
  const sinConexion = !navigator.onLine;
  return (
    <div className="contenedor estado-carga" role="alert">
      <p>
        {sinConexion
          ? "Estás sin conexión y esta sección todavía no se ha guardado en tu dispositivo."
          : error?.status === 404
            ? "No encontramos esta página."
            : error?.sinServidor
              ? `${error.message} Las secciones que ya visitaste siguen disponibles.`
              : "No pudimos cargar la información. Intenta de nuevo en un momento."}
      </p>
      <button className="ver-mapa" onClick={() => window.location.reload()}>Reintentar</button>
    </div>
  );
}
