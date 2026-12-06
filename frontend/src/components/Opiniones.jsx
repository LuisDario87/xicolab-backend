import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { copiaGuardada, enCacheSesion, enviarOGuardar, guardarEnCacheSesion, leer, MENSAJE_EN_COLA, olvidar } from "../api";
import { pendientePorClave } from "../cola";
import { API } from "../data/sitio";
import { useSesion } from "../context/Sesion";
import AvisoCorreo from "./AvisoCorreo";

const fecha = (f) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
const estrellasTexto = (n) => "★".repeat(n) + "☆".repeat(5 - n);

// Selector de 1 a 5 estrellas accesible (botones de radio)
function SelectorEstrellas({ valor, onCambio }) {
  return (
    <fieldset className="selector-estrellas">
      <legend>Tu calificación</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= valor ? "llena" : ""} title={`${n} de 5`}>
          <input type="radio" name="calificacion" value={n} checked={valor === n} onChange={() => onCambio(n)} className="sr-only" />
          <span aria-hidden="true">★</span>
          <span className="sr-only">{n} {n === 1 ? "estrella" : "estrellas"}</span>
        </label>
      ))}
    </fieldset>
  );
}

// Botón que va en cada lugar: muestra el promedio y abre la ventana de opiniones
export function BotonOpiniones({ atractivo, destinoSlug }) {
  const [abierto, setAbierto] = useState(false);
  const { total, promedio } = atractivo.opiniones || { total: 0 };
  return (
    <>
      <button className="boton-opiniones" onClick={() => setAbierto(true)}>
        {total > 0 ? (
          <>
            <span aria-hidden="true">★</span> {promedio} · {total} {total === 1 ? "opinión" : "opiniones"}
          </>
        ) : (
          <>
            <span aria-hidden="true">☆</span> Sé el primero en opinar
          </>
        )}
      </button>
      {abierto && <VentanaOpiniones atractivo={atractivo} destinoSlug={destinoSlug} onClose={() => setAbierto(false)} />}
    </>
  );
}

function VentanaOpiniones({ atractivo, destinoSlug, onClose }) {
  const { usuario } = useSesion();
  const { pathname } = useLocation();
  const url = `/api/v1/atractivos/${atractivo.id_atractivo}/opiniones`;
  // Si ya se habían visto las opiniones de este lugar, aparecen al instante y se actualizan detrás
  const [datos, setDatos] = useState(() => enCacheSesion(url));
  const [error, setError] = useState("");
  const [calificacion, setCalificacion] = useState(() => enCacheSesion(url)?.mia?.calificacion || 0);
  const [comentario, setComentario] = useState(() => enCacheSesion(url)?.mia?.comentario || "");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [vuelta, setVuelta] = useState(0);
  const cerrarRef = useRef(null);

  useEffect(() => {
    cerrarRef.current?.focus();
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  // Opinión escrita sin conexión que todavía no se envía (se guarda en el dispositivo)
  const clave = `opinion-${atractivo.id_atractivo}`;
  const [pendiente, setPendiente] = useState(null);
  const [sinRed, setSinRed] = useState(false);

  useEffect(() => {
    let vigente = true;
    const revisar = () =>
      pendientePorClave(clave).then((p) => {
        if (!vigente) return;
        setPendiente(p);
        if (p?.metodo === "PUT") {
          setCalificacion(p.cuerpo.calificacion);
          setComentario(p.cuerpo.comentario || "");
        }
      });
    revisar();
    const alCambiar = () => revisar();
    const alRefrescar = () => setVuelta((n) => n + 1);
    window.addEventListener("xplora:cola", alCambiar);
    window.addEventListener("xplora:refrescar", alRefrescar);
    return () => {
      vigente = false;
      window.removeEventListener("xplora:cola", alCambiar);
      window.removeEventListener("xplora:refrescar", alRefrescar);
    };
  }, [clave]);

  useEffect(() => {
    let vigente = true;
    const mostrar = (d, pendienteAhora) => {
      setDatos(d);
      if (pendienteAhora) return; // no pisar lo que el usuario escribió sin conexión
      setCalificacion(d.mia?.calificacion || 0);
      setComentario(d.mia?.comentario || "");
    };
    leer(url).then(
      async (d) => {
        guardarEnCacheSesion(url, d);
        if (vigente) setSinRed(false);
        if (vigente) mostrar(d, await pendientePorClave(clave));
      },
      async (err) => {
        if (!vigente) return;
        if (!err.sinServidor) return setError(err.message);
        // Sin conexión: se muestra la última copia guardada y se puede opinar igual
        setSinRed(true);
        const copia = enCacheSesion(url) || (await copiaGuardada(url));
        if (vigente && copia) mostrar(copia, await pendientePorClave(clave));
      }
    );
    return () => {
      vigente = false;
    };
  }, [url, clave, vuelta]);

  // Tras guardar o borrar: recargar opiniones y el promedio que se ve en la tarjeta
  const actualizado = (texto) => {
    setAviso(texto);
    olvidar(API.destino(destinoSlug));
    window.dispatchEvent(new Event("xplora:refrescar"));
    setVuelta((n) => n + 1);
  };
  const opcionesCola = (descripcion) => ({ descripcion, clave, olvidar: [API.destino(destinoSlug)] });

  const guardar = async (e) => {
    e.preventDefault();
    if (!calificacion) return setError("Elige de 1 a 5 estrellas.");
    setError("");
    setAviso("");
    setGuardando(true);
    try {
      const { enCola } = await enviarOGuardar(
        `/api/v1/atractivos/${atractivo.id_atractivo}/mi-opinion`,
        { calificacion, comentario },
        "PUT",
        opcionesCola(`Opinión de ${atractivo.nombre}`)
      );
      if (enCola) setAviso(MENSAJE_EN_COLA);
      else actualizado(datos?.mia ? "Actualizamos tu opinión." : "¡Gracias! Tu opinión se publicó.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    if (!window.confirm("¿Borrar tu opinión de este lugar?")) return;
    setError("");
    setAviso("");
    try {
      const { enCola } = await enviarOGuardar(
        `/api/v1/atractivos/${atractivo.id_atractivo}/mi-opinion`,
        undefined,
        "DELETE",
        opcionesCola(`Borrar opinión de ${atractivo.nombre}`)
      );
      setCalificacion(0);
      setComentario("");
      if (enCola) setAviso(MENSAJE_EN_COLA);
      else actualizado("Borramos tu opinión.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-fondo" onClick={onClose}>
      <div className="ventana-opiniones" role="dialog" aria-modal="true" aria-labelledby="op-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="ventana-cabeza">
          <h2 id="op-titulo">Opiniones de {atractivo.nombre}</h2>
          <button ref={cerrarRef} className="cerrar" onClick={onClose} aria-label="Cerrar">×</button>
        </div>

        {datos && (
          <p className="op-resumen">
            {datos.total > 0 ? (
              <>
                <span className="op-promedio">{datos.promedio}</span>
                <span aria-hidden="true" className="op-estrellas">{estrellasTexto(Math.round(datos.promedio))}</span>
                <span>{datos.total} {datos.total === 1 ? "opinión" : "opiniones"}</span>
              </>
            ) : (
              "Aún no hay opiniones de este lugar."
            )}
          </p>
        )}

        {usuario?.verificado === false ? (
          <AvisoCorreo accion="publicar tu opinión" />
        ) : usuario ? (
          <form className="formulario op-formulario" onSubmit={guardar}>
            <h3>{datos?.mia ? "Tu opinión" : "Deja tu opinión"}</h3>
            {pendiente ? (
              <p className="form-aviso" role="status">
                ⏳ {pendiente.metodo === "DELETE" ? "El borrado de tu opinión" : "Tu opinión"} está guardada en tu dispositivo y se
                enviará sola cuando vuelva la conexión.
              </p>
            ) : (
              sinRed && <p className="form-aviso">Estás sin conexión: puedes dejar tu opinión y se enviará cuando vuelva la señal.</p>
            )}
            {datos?.mia?.oculta && (
              <p className="form-aviso">El equipo de XplorA ocultó tu opinión porque no cumple las reglas de la comunidad.</p>
            )}
            <SelectorEstrellas valor={calificacion} onCambio={setCalificacion} />
            <label>
              Comentario (opcional)
              <textarea
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="¿Cómo te fue? ¿Qué tan accesible es el lugar?"
              />
              <small>{comentario.length}/1000 · Se publicará con tu nombre: {usuario.nombre.split(" ")[0]}</small>
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            {aviso && <p className="form-ok" role="status">{aviso}</p>}
            <div className="propuesta-acciones">
              <button className="boton-principal" disabled={guardando}>
                {guardando ? "Guardando…" : datos?.mia ? "Actualizar opinión" : "Publicar opinión"}
              </button>
              {datos?.mia && (
                <button type="button" className="boton-secundario" onClick={borrar}>Borrar mi opinión</button>
              )}
            </div>
          </form>
        ) : (
          <p className="op-iniciar">
            <Link to="/login" state={{ desde: pathname }} className="boton-principal">Inicia sesión para opinar</Link>
          </p>
        )}

        {!usuario && error && <p className="form-error" role="alert">{error}</p>}
        {!datos && !error && <p>{sinRed ? "Las opiniones de otros visitantes se verán cuando vuelva la conexión." : "Cargando opiniones…"}</p>}

        {datos?.opiniones.length > 0 && (
          <ul className="op-lista">
            {datos.opiniones.map((o) => (
              <li key={o.id} className={o.es_mia ? "mia" : ""}>
                <div className="op-cabeza">
                  <strong>{o.autor}{o.es_mia && " (tú)"}</strong>
                  <span className="op-estrellas" role="img" aria-label={`${o.calificacion} de 5 estrellas`}>{estrellasTexto(o.calificacion)}</span>
                </div>
                {o.comentario && <p className="pre">{o.comentario}</p>}
                <small>{fecha(o.fecha)}{o.editada && " · editada"}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
