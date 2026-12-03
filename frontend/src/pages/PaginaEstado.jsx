import { Navigate, useParams } from "react-router-dom";
import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import Mapa from "../components/Mapa";
import Parrafos from "../components/Parrafos";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API, rutaDestino } from "../data/sitio";

// Página de un estado (ej. /estados/puebla): portada, Pueblos Mágicos, "Acerca de" y mapa
function PaginaEstado() {
  const { estado: slug } = useParams();
  const { datos: estado, error, cargando } = useApi(API.estado(slug));
  if (cargando) return <Cargando />;
  if (error) return <ErrorCarga error={error} />;
  if (!estado.tiene_portal) return <Navigate to="/estados" replace />;

  return (
    <>
      <Hero
        imagen={estado.imagen_portada || estado.imagen}
        titulo={estado.nombre}
        volver={{ ruta: "/", texto: "Inicio" }}
        descripcion={estado.resumen}
      />

      <section className="contenedor" aria-labelledby="t-pueblos">
        <h2 id="t-pueblos" className="titulo-seccion">Pueblos Mágicos</h2>
        {estado.destinos.length === 0 ? (
          <p className="parrafo">Muy pronto agregaremos destinos de {estado.nombre}.</p>
        ) : (
          <div className="grid-4">
            {estado.destinos.map((d) => (
              <Tarjeta key={d.slug} nombre={d.nombre} imagen={d.imagen} ruta={rutaDestino(d)} />
            ))}
          </div>
        )}
      </section>

      {estado.descripcion && (
        <section className="contenedor acerca-de" aria-labelledby="t-acerca">
          <h2 id="t-acerca">Acerca de {estado.nombre}</h2>
          <Parrafos texto={estado.descripcion} />
        </section>
      )}

      <section className="contenedor">
        <Mapa titulo={`Mapa de ${estado.nombre}`} latitud={estado.latitud} longitud={estado.longitud} nivel="estado" />
      </section>
    </>
  );
}

export default PaginaEstado;
