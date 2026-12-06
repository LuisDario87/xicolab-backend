import FormLugar from "../components/FormLugar";
import { Cargando, ErrorCarga } from "../components/Estado";
import { enviarOGuardar, formularioLugar, MENSAJE_EN_COLA, useLeer } from "../api";
import { useSesion } from "../context/Sesion";
import AvisoCorreo from "../components/AvisoCorreo";

const ESTADO = { pendiente: "En revisión", aprobada: "Aprobada y publicada", rechazada: "No aprobada" };
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "");

// Panel del prestador: propone su negocio y ve en qué va su propuesta
function PanelPrestador() {
  const { usuario } = useSesion();
  // Se muestra al instante lo último guardado y se actualiza en segundo plano
  const cat = useLeer("/api/v1/catalogo");
  const prop = useLeer("/api/v1/prestador/propuestas");
  const catalogo = cat.datos;
  const propuestas = prop.datos;

  if (cat.error || prop.error) return <ErrorCarga error={cat.error || prop.error} />;
  if (!catalogo || !propuestas) return <Cargando />;

  const proponer = async (datos, foto) => {
    const { enCola } = await enviarOGuardar("/api/v1/prestador/propuestas", formularioLugar(datos, foto), "POST", {
      descripcion: `Propuesta: ${datos.nombre}`,
      olvidar: ["/api/v1/prestador/propuestas"],
    });
    if (enCola) return `${MENSAJE_EN_COLA} Después aparecerá en "Mis propuestas".`;
    prop.recargar();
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
        {usuario.verificado === false ? (
          <AvisoCorreo accion="enviar propuestas" />
        ) : (
          <FormLugar catalogo={catalogo} soloNegocios conFoto textoBoton="Enviar propuesta" onEnviar={proponer} />
        )}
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
