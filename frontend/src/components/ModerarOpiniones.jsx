import { useState } from "react";
import { enviar, olvidar, useLeer } from "../api";

const fecha = (f) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

// Pestaña del panel de desarrollador: ver las últimas opiniones y ocultar/mostrar las que no cumplan las reglas
function ModerarOpiniones() {
  const lista = useLeer("/api/v1/desarrollador/opiniones"); // al instante si ya se había abierto
  const [error, setError] = useState("");
  const opiniones = lista.error ? [] : lista.datos;

  const cambiar = async (o) => {
    try {
      await enviar(`/api/v1/desarrollador/opiniones/${o.id_opinion}/${o.visible ? "ocultar" : "mostrar"}`);
      olvidar(); // los promedios públicos cambian
      lista.recargar();
    } catch (err) {
      setError(err.message);
    }
  };

  if (opiniones === null) return <p>Cargando opiniones…</p>;
  const mensajeError = error || lista.error?.message;
  return (
    <>
      {mensajeError && <p className="form-error" role="alert">{mensajeError}</p>}
      {opiniones.length === 0 ? (
        <p className="parrafo">Todavía no hay opiniones de usuarios.</p>
      ) : (
        <ul className="lista-propuestas">
          {opiniones.map((o) => (
            <li key={o.id_opinion} className={`panel-tarjeta propuesta ${o.visible ? "" : "rechazada"}`}>
              <div className="propuesta-cabeza">
                <h3>{o.lugar}</h3>
                <span className="op-estrellas" role="img" aria-label={`${o.calificacion} de 5 estrellas`}>
                  {"★".repeat(o.calificacion) + "☆".repeat(5 - o.calificacion)}
                </span>
              </div>
              <p className="propuesta-meta">
                {o.destino} · {o.usuario} ({o.email}) · {fecha(o.fecha_actualizacion)}
                {!o.visible && " · OCULTA"}
              </p>
              {o.comentario ? <p className="pre">{o.comentario}</p> : <p className="propuesta-meta">Sin comentario</p>}
              <div className="propuesta-acciones">
                <button className={o.visible ? "boton-eliminar" : "boton-secundario"} onClick={() => cambiar(o)}>
                  {o.visible ? "Ocultar" : "Volver a mostrar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default ModerarOpiniones;
