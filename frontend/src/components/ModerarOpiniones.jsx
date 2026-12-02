import { useEffect, useState } from "react";
import { enviar, leer, olvidar } from "../api";

const fecha = (f) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

// Pestaña del panel de desarrollador: ver las últimas opiniones y ocultar/mostrar las que no cumplan las reglas
function ModerarOpiniones() {
  const [resultado, setResultado] = useState({ vuelta: -1, filas: [] });
  const [vuelta, setVuelta] = useState(0);
  const [error, setError] = useState("");
  const opiniones = resultado.vuelta === vuelta ? resultado.filas : null;

  useEffect(() => {
    let vigente = true;
    leer("/api/v1/desarrollador/opiniones").then(
      (filas) => vigente && setResultado({ vuelta, filas }),
      (err) => {
        if (!vigente) return;
        setResultado({ vuelta, filas: [] });
        setError(err.message);
      }
    );
    return () => {
      vigente = false;
    };
  }, [vuelta]);

  const cambiar = async (o) => {
    try {
      await enviar(`/api/v1/desarrollador/opiniones/${o.id_opinion}/${o.visible ? "ocultar" : "mostrar"}`);
      olvidar(); // los promedios públicos cambian
      setVuelta((n) => n + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  if (opiniones === null) return <p>Cargando opiniones…</p>;
  return (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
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
