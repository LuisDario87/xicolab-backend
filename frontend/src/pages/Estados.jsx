import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import { estados, heroes } from "../data/sitio";

function Estados() {
  return (
    <>
      <Hero imagen={heroes.estados} titulo="Estados de México" centrado />
      <section className="contenedor" aria-labelledby="t-estados">
        <div className="encabezado-pill">
          <h2 id="t-estados">Estados</h2>
          <p>Recorre México a través de sus 32 entidades federativas y descubre sus paisajes, tradiciones, sabores y destinos.</p>
        </div>
        <div className="grid-4 con-lineas">
          {estados.map((e) => (
            <Tarjeta key={e.nombre} nombre={e.nombre} imagen={e.imagen} ruta={e.ruta} />
          ))}
        </div>
      </section>
    </>
  );
}

export default Estados;
