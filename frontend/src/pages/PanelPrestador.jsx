import { useCallback, useEffect, useState } from "react";
import FormLugar from "../components/FormLugar";
import { Cargando, ErrorCarga } from "../components/Estado";
import { enviar, formularioLugar, leer } from "../api";
import { useSesion } from "../context/Sesion";

const ESTADO = { pendiente: "En revisión", aprobada: "Aprobada y publicada", rechazada: "No aprobada" };
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "");

// Panel del prestador: propone su negocio y ve en qué va su propuesta
function PanelPrestador() {
  const { usuario } = useSesion();
  const [catalogo, setCatalogo] = useState(null);
  const [propuestas, setPropuestas] = useState(null);
  const [error, setError] = useState(null);

  const cargarPropuestas = useCallback(() => leer("/api/v1/prestador/propuestas").then(setPropuestas, setError), []);

  useEffect(() => {
    leer("/api/v1/catalogo").then(setCatalogo, setError);
    cargarPropuestas();
  }, [cargarPropuestas]);

  if (error) return <ErrorCarga error={error} />;
  if (!catalogo || !propuestas) return <Cargando />;

  const proponer = async (datos, foto) => {
    await enviar("/api/v1/prestador/propuestas", formularioLugar(datos, foto));
    await cargarPropuestas();
    return "¡Gracias! Recibimos tu propuesta. El equipo de XplorA la revisará y aquí verás si fue aprobada.";
  };

  return (
    <div className="contenedor panel">
      <header className="panel-encabezado">
        <h1>Promueve tu negocio</h1>
        <p>
          Hola, {usuario.nombre}. Cuéntanos de tu negocio: el equipo de XplorA revisará tu propuesta y, si se aprueba,
          aparecerá en la app con su información de accesibilidad.
        </p>
      </header>

      <section className="panel-tarjeta">
        <h2>Nueva propuesta</h2>
        <FormLugar catalogo={catalogo} soloNegocios conFoto textoBoton="Enviar propuesta" onEnviar={proponer} />
        <p className="propuesta-meta">La foto solo la verá el equipo de XplorA hasta que tu propuesta sea aprobada.</p>
      </section>

      <section>
        <h2 className="panel-subtitulo">Mis propuestas</h2>
        {propuestas.length === 0 ? (
          <p className="parrafo">Aún no has enviado propuestas.</p>
        ) : (
          <ul className="lista-propuestas">
            {propuestas.map((p) => (
              <li key={p.id_propuesta} className={`panel-tarjeta propuesta ${p.estado}`}>
                <div className="propuesta-cabeza">
                  <h3>{p.nombre}</h3>
                  <span className={`estado-etiqueta ${p.estado}`}>{ESTADO[p.estado]}</span>
                </div>
                <p className="propuesta-meta">
                  {p.seccion} · {p.destino} · enviada el {fecha(p.fecha_creacion)}
                  {p.fecha_revision && ` · revisada el ${fecha(p.fecha_revision)}`}
                </p>
                {p.tiene_imagen && (
                  <figure className="propuesta-foto">
                    <img src={`/api/v1/propuestas/${p.id_propuesta}/imagen`} alt={p.imagen_nombre || `Foto de ${p.nombre}`} loading="lazy" />
                  </figure>
                )}
                {p.comentario && <p className="pre">Comentario del equipo: {p.comentario}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default PanelPrestador;
