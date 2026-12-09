import { Navigate, useParams } from "react-router-dom";
import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import Mapa from "../components/Mapa";
import Parrafos from "../components/Parrafos";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API, categoriasConContenido } from "../data/sitio";

// Página de un destino (ej. /destinos/xicotepec): portada, categorías, "Acerca de" y mapa
function PaginaDestino() {
  const { destino: slug } = useParams();
  const { datos, error, cargando } = useApi(API.destino(slug));
  if (cargando) return <Cargando />;
  if (error) return <ErrorCarga error={error} />;

  const { destino } = datos;
  if (!destino.tiene_portal) return <Navigate to={`/estados/${destino.estado.slug}`} replace />;
  // Se muestran todas las categorías; las que aún no tienen lugares aparecen como "Próximamente"
  const conLugares = new Set(categoriasConContenido(datos.categorias).map((c) => c.slug));
  const categorias = datos.categorias;

  return (
    <>
      <Hero
        imagen={destino.imagen_portada || destino.imagen}
        titulo={destino.nombre_corto}
        volver={{ ruta: `/estados/${destino.estado.slug}`, texto: destino.estado.nombre }}
        descripcion={destino.resumen}
      />

      <section className="contenedor" aria-label="Categorías">
        {categorias.length === 0 ? (
          <p className="parrafo">Muy pronto agregaremos lugares de {destino.nombre}.</p>
        ) : (
          <div className="grid-categorias">
            {categorias.map((c, i) => (
              <Tarjeta
                key={c.slug}
                nombre={c.nombre}
                imagen={c.imagen}
                ruta={conLugares.has(c.slug) ? `/destinos/${destino.slug}/${c.slug}` : null}
                className={i >= 3 ? "ancha" : ""}
                tamanos="(max-width: 760px) 100vw, 50vw"
              />
            ))}
          </div>
        )}
      </section>

      {destino.descripcion && (
        <section className="contenedor acerca-de" aria-labelledby="t-acerca">
          <h2 id="t-acerca">Acerca de {destino.nombre_corto}</h2>
          <Parrafos texto={destino.descripcion} />
        </section>
      )}

      <section className="contenedor">
        <Mapa titulo={`Mapa de ${destino.nombre}`} latitud={destino.latitud} longitud={destino.longitud} nivel="destino" />
      </section>
    </>
  );
}

export default PaginaDestino;
