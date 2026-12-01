import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API, heroes, rutaEstado } from "../data/sitio";

function Estados() {
  const { datos, error, cargando } = useApi(API.estados);
  return (
    <>
      <Hero imagen={heroes.estados} titulo="Estados de México" centrado />
      <section className="contenedor" aria-labelledby="t-estados">
        <div className="encabezado-pill">
          <h2 id="t-estados">Estados</h2>
          <p>Recorre México a través de sus 32 entidades federativas y descubre sus paisajes, tradiciones, sabores y destinos.</p>
        </div>
        {cargando ? <Cargando /> : error ? <ErrorCarga error={error} /> : (
          <div className="grid-4 con-lineas">
            {datos.map((e) => (
              <Tarjeta key={e.slug} nombre={e.nombre} imagen={e.imagen} ruta={rutaEstado(e)} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default Estados;
