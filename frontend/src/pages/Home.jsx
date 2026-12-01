import { useState } from "react";
import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API, heroes, rutaDestino, rutaEstado, sinAcentos } from "../data/sitio";


function Home() {
  const [busqueda, setBusqueda] = useState("");
  const estados = useApi(API.estados);
  const destinos = useApi(API.destinos);
  const q = sinAcentos(busqueda.trim());

  // Destacados: primero los que ya tienen portal
  const destinosFiltrados = (destinos.datos || [])
    .filter((d) => d.destacado && sinAcentos(d.nombre).includes(q))
    .sort((a, b) => b.tiene_portal - a.tiene_portal);
  const estadosFiltrados = (estados.datos || []).filter((e) => sinAcentos(e.nombre).includes(q));

  return (
    <>
      <Hero imagen={heroes.home} titulo="Descubre lugares increíbles" centrado>
        <form className="search-box" role="search" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="buscar" className="sr-only">Buscar destino o estado</label>
          <input
            id="buscar"
            type="search"
            placeholder="Ejemplo: Xicotepec de Juárez"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <button aria-label="Buscar" type="submit">
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </form>
      </Hero>

      <section className="contenedor" aria-labelledby="t-destinos">
        <div className="encabezado-pill">
          <h2 id="t-destinos">Destinos y experiencias sugeridas</h2>
          <p>Pueblos Mágicos que ya tienen su portal en XplorA. Entra y mira la información accesible de cada destino.</p>
        </div>
        {destinos.cargando ? <Cargando /> : destinos.error ? <ErrorCarga error={destinos.error} /> : (
          <>
            <div className="grid-4">
              {destinosFiltrados.map((d) => (
                <Tarjeta key={d.slug} nombre={d.nombre} subtitulo={d.estado} imagen={d.imagen} ruta={rutaDestino(d)} />
              ))}
            </div>
            {destinosFiltrados.length === 0 && <p className="vacio">No encontramos destinos con ese nombre.</p>}
          </>
        )}
      </section>

      <section className="contenedor" aria-labelledby="t-estados">
        <div className="encabezado-pill">
          <h2 id="t-estados">Estados</h2>
          <p>Recorre México a través de sus 32 entidades federativas y descubre sus paisajes, tradiciones, sabores y destinos.</p>
        </div>
        {estados.cargando ? <Cargando /> : estados.error ? <ErrorCarga error={estados.error} /> : (
          <>
            <div className="grid-4 con-lineas">
              {estadosFiltrados.map((e) => (
                <Tarjeta key={e.slug} nombre={e.nombre} imagen={e.imagen} ruta={rutaEstado(e)} />
              ))}
            </div>
            {estadosFiltrados.length === 0 && <p className="vacio">No encontramos estados con ese nombre.</p>}
          </>
        )}
      </section>
    </>
  );
}

export default Home;
