import { useState } from "react";
import { Link } from "react-router-dom";
import FormLugar from "../components/FormLugar";
import EliminarLugares from "../components/EliminarLugares";
import ModerarOpiniones from "../components/ModerarOpiniones";
import AdminEstados from "../components/AdminEstados";
import AdminCategorias from "../components/AdminCategorias";
import AdminPueblos from "../components/AdminPueblos";
import { Cargando, ErrorCarga } from "../components/Estado";
import { enviar, enviarOGuardar, formularioLugar, MENSAJE_EN_COLA, olvidar, useLeer } from "../api";
import { API } from "../data/sitio";
import { useSesion } from "../context/Sesion";

const ESTADO = { pendiente: "En revisión", aprobada: "Aprobada", rechazada: "Rechazada" };
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "");

// Panel del equipo XplorA: agregar lugares y revisar propuestas de prestadores
function PanelAdministrador() {
  const { usuario } = useSesion();
  const [pestana, setPestana] = useState("agregar");
  // Se muestra al instante lo último guardado y se actualiza en segundo plano
  const cat = useLeer("/api/v1/catalogo");
  const prop = useLeer("/api/v1/administrador/propuestas");
  const catalogo = cat.datos;
  const propuestas = prop.datos;
  const cargarPropuestas = prop.recargar;

  if (cat.error || prop.error) return <ErrorCarga error={cat.error || prop.error} />;
  if (!catalogo || !propuestas) return <Cargando />;

  const pendientes = propuestas.filter((p) => p.estado === "pendiente").length;

  const agregar = async (datos, foto) => {
    // Se manda como formulario (multipart) para poder incluir la imagen
    const { enCola } = await enviarOGuardar("/api/v1/administrador/atractivos", formularioLugar(datos, foto), "POST", {
      descripcion: `Lugar nuevo: ${datos.nombre}`,
    });
    if (enCola) return MENSAJE_EN_COLA;
    const d = catalogo.destinos.find((x) => x.id_destino === datos.id_destino);
    if (d) olvidar(API.destino(d.slug)); // para que la página pública lo muestre al volver
    return `Listo: "${datos.nombre}" se guardó en la base de datos${foto ? " con su imagen" : ""}${d?.tiene_portal ? " y ya aparece en la app" : ""}.`;
  };

  const revisar = async (p, accion) => {
    const comentario = accion === "rechazar" ? window.prompt("Motivo del rechazo (opcional, lo verá el prestador):") : "";
    if (comentario === null) return; // canceló
    try {
      // Aprobar o rechazar necesita conexión: depende de cómo está la propuesta en el servidor en ese momento
      await enviar(`/api/v1/administrador/propuestas/${p.id_propuesta}/${accion}`, { comentario });
      const d = catalogo.destinos.find((x) => x.id_destino === p.id_destino);
      if (d) olvidar(API.destino(d.slug));
      cargarPropuestas();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="contenedor panel">
      <header className="panel-encabezado">
        <h1>Panel de administrador</h1>
        <p>Hola, {usuario.nombre}. Lo que agregues aquí se guarda directamente en la base de datos.</p>
      </header>

      <div className="cuenta-pestanas panel-pestanas" role="tablist">
        <button role="tab" aria-selected={pestana === "agregar"} className={pestana === "agregar" ? "activa" : ""} onClick={() => setPestana("agregar")}>
          Agregar lugar
        </button>
        <button role="tab" aria-selected={pestana === "eliminar"} className={pestana === "eliminar" ? "activa" : ""} onClick={() => setPestana("eliminar")}>
          Eliminar lugares
        </button>
        <button role="tab" aria-selected={pestana === "estados"} className={pestana === "estados" ? "activa" : ""} onClick={() => setPestana("estados")}>
          Estados
        </button>
        <button role="tab" aria-selected={pestana === "pueblos"} className={pestana === "pueblos" ? "activa" : ""} onClick={() => setPestana("pueblos")}>
          Pueblos
        </button>
        <button role="tab" aria-selected={pestana === "categorias"} className={pestana === "categorias" ? "activa" : ""} onClick={() => setPestana("categorias")}>
          Categorías
        </button>
        <button role="tab" aria-selected={pestana === "propuestas"} className={pestana === "propuestas" ? "activa" : ""} onClick={() => setPestana("propuestas")}>
          Propuestas {pendientes > 0 && <span className="insignia">{pendientes}</span>}
        </button>
        <button role="tab" aria-selected={pestana === "opiniones"} className={pestana === "opiniones" ? "activa" : ""} onClick={() => setPestana("opiniones")}>
          Opiniones
        </button>
      </div>

      {pestana === "agregar" ? (
        <section className="panel-tarjeta">
          <FormLugar catalogo={catalogo} conCalificacion conFoto textoBoton="Guardar lugar" onEnviar={agregar} />
        </section>
      ) : pestana === "estados" ? (
        <AdminEstados />
      ) : pestana === "pueblos" ? (
        <AdminPueblos onCatalogoCambio={cat.recargar} />
      ) : pestana === "categorias" ? (
        <AdminCategorias onCatalogoCambio={cat.recargar} />
      ) : pestana === "opiniones" ? (
        <ModerarOpiniones />
      ) : pestana === "eliminar" ? (
        <section className="panel-tarjeta">
          <EliminarLugares catalogo={catalogo} />
        </section>
      ) : propuestas.length === 0 ? (
        <p className="parrafo">Todavía no hay propuestas de prestadores.</p>
      ) : (
        <ul className="lista-propuestas">
          {propuestas.map((p) => (
            <li key={p.id_propuesta} className={`panel-tarjeta propuesta ${p.estado}`}>
              <div className="propuesta-cabeza">
                <h3>{p.nombre}</h3>
                <span className={`estado-etiqueta ${p.estado}`}>{ESTADO[p.estado]}</span>
              </div>
              <p className="propuesta-meta">
                {p.categoria} › {p.seccion} · {p.destino} · enviada el {fecha(p.fecha_creacion)} por {p.prestador} ({p.prestador_email})
              </p>
              {p.tiene_imagen ? (
                <figure className="propuesta-foto">
                  <img src={`/api/v1/propuestas/${p.id_propuesta}/imagen`} alt={p.imagen_nombre || `Foto de ${p.nombre}`} loading="lazy" />
                  <figcaption>{p.imagen_nombre} · foto privada hasta que apruebes</figcaption>
                </figure>
              ) : (
                p.estado === "pendiente" && <p className="propuesta-meta">Sin foto.</p>
              )}
              <p className="pre">{p.descripcion}</p>
              <dl className="propuesta-datos">
                {p.ubicacion && (<><dt>Ubicación</dt><dd>{p.ubicacion}</dd></>)}
                {p.horarios && (<><dt>Horario</dt><dd>{p.horarios}</dd></>)}
                {p.telefono && (<><dt>Teléfono</dt><dd>{p.telefono}</dd></>)}
                {p.accesibilidad.length > 0 && (<><dt>Accesibilidad</dt><dd>{p.accesibilidad.map((a) => catalogo.accesibilidad.find((t) => t.clave === a)?.nombre || a).join(", ")}</dd></>)}
                {p.comentario && (<><dt>Comentario</dt><dd>{p.comentario}</dd></>)}
              </dl>
              {p.estado === "pendiente" ? (
                <div className="propuesta-acciones">
                  <button className="boton-principal" onClick={() => revisar(p, "aprobar")}>Aprobar y publicar</button>
                  <button className="boton-secundario" onClick={() => revisar(p, "rechazar")}>Rechazar</button>
                </div>
              ) : (
                p.estado === "aprobada" && (
                  <p className="propuesta-meta">
                    Publicada el {fecha(p.fecha_revision)}.{" "}
                    <Link to={`/destinos/${catalogo.destinos.find((d) => d.id_destino === p.id_destino)?.slug}`}>Ver destino</Link>
                  </p>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default PanelAdministrador;
