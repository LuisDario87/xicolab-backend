import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { colaDelUsuario, descartar, pedirSincronizacion, reintentar } from "../cola";
import { useSesion } from "../context/Sesion";

const ESTADO = {
  pendiente: "Se enviará cuando vuelva la conexión.",
  sesion: "Tu sesión se cerró: inicia sesión y se enviará solo.",
};

// Muestra lo que se envió sin conexión y todavía está en el dispositivo, y avisa cuando ya se mandó
function EnviosPendientes() {
  const { usuario } = useSesion();
  const [items, setItems] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const [enviados, setEnviados] = useState([]);

  useEffect(() => {
    let vivo = true;
    const cargar = () =>
      colaDelUsuario().then((l) => {
        if (!vivo) return;
        setItems(l);
        if (!l.length) setAbierto(false);
      });
    cargar();
    if (usuario) pedirSincronizacion(); // al iniciar sesión se manda lo que esperaba sesión
    const alEnviar = (e) => {
      setEnviados(e.detail);
      setTimeout(() => vivo && setEnviados([]), 7000);
    };
    window.addEventListener("xplora:cola", cargar);
    window.addEventListener("xplora:enviados", alEnviar);
    return () => {
      vivo = false;
      window.removeEventListener("xplora:cola", cargar);
      window.removeEventListener("xplora:enviados", alEnviar);
    };
  }, [usuario]);

  if (!items.length && !enviados.length) return null;

  return (
    <div className="envios-pendientes" role="region" aria-label="Envíos sin conexión">
      {enviados.length > 0 && (
        <p className="envios-ok" role="status">
          ✓ Ya hay conexión: se {enviados.length === 1 ? "envió" : "enviaron"} {enviados.map((x) => x.descripcion).join(", ")}.
        </p>
      )}
      {items.length > 0 && (
        <>
          <button className="envios-boton" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
            ⏳ {items.length} {items.length === 1 ? "envío pendiente" : "envíos pendientes"}
          </button>
          {abierto && (
            <div className="envios-lista">
              <p className="propuesta-meta">Se guardaron en tu dispositivo porque no había conexión.</p>
              <ul>
                {items.map((x) => (
                  <li key={x.id} className={x.estado}>
                    <strong>{x.descripcion}</strong>
                    <small>
                      {x.estado === "error" ? `No se pudo enviar: ${x.error}` : ESTADO[x.estado] || ESTADO.pendiente}
                      {x.estado === "sesion" && !usuario && (
                        <>
                          {" "}
                          <Link to="/login">Iniciar sesión</Link>
                        </>
                      )}
                    </small>
                    <div className="envios-acciones">
                      {x.estado === "error" && (
                        <button className="enlace" onClick={() => reintentar(x.id)}>Reintentar</button>
                      )}
                      <button
                        className="enlace"
                        onClick={() => window.confirm(`¿Descartar "${x.descripcion}"? No se enviará.`) && descartar(x.id)}
                      >
                        Descartar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {navigator.onLine && (
                <button className="boton-secundario" onClick={() => pedirSincronizacion()}>Enviar ahora</button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default EnviosPendientes;
