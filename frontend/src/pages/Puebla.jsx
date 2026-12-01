import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import Mapa from "../components/Mapa";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API, heroes, rutaDestino } from "../data/sitio";

function Puebla() {
  const { datos, error, cargando } = useApi(API.destinos);
  const pueblos = (datos || []).filter((d) => d.estado_slug === "puebla");

  return (
    <>
      <Hero
        imagen={heroes.puebla}
        titulo="Puebla"
        descripcion="Naturaleza, tradición y arquitectura son algunos de los elementos que caracterizan a este estado. Aventúrate a conocer su capital que es Ciudad Patrimonio, y sus doce Pueblos Mágicos."
      />

      <section className="contenedor" aria-labelledby="t-pueblos">
        <h2 id="t-pueblos" className="titulo-seccion">Pueblos Mágicos</h2>
        {cargando ? <Cargando /> : error ? <ErrorCarga error={error} /> : (
          <div className="grid-4">
            {pueblos.map((p) => (
              <Tarjeta key={p.slug} nombre={p.nombre} imagen={p.imagen} ruta={rutaDestino(p)} />
            ))}
          </div>
        )}
      </section>

      <section className="contenedor acerca-de" aria-labelledby="t-acerca">
        <h2 id="t-acerca">Acerca de Puebla</h2>
        <p>
          Puebla, estado reconocido por su gran valor histórico, por la riqueza de una gastronomía que nos brinda los
          mejores moles, por la calidez de la gente, quienes siempre sonríen y que reciben a todo mundo con los brazos
          abiertos. Además, en cada uno de sus pueblos cuentan con una personalidad particular que espera ser descubierta
          por ti. La superficie del estado de Puebla forma parte de la Sierra Madre del Sur, la Sierra Madre Oriental y la
          Llanura Costera del Golfo. Su nombre significa simplemente “población”, según Fray Toribio de Benavente.
        </p>
        <p>
          Colinda con los estados de Hidalgo, Veracruz, Oaxaca, Guerrero, Morelos, Tlaxcala y Estado de México. Su clima
          va desde el templado subhúmedo hasta el semiseco en sus diversas regiones; y tiene una temperatura media anual
          de 17.5 °C. Sus doce Pueblos Mágicos son Cuetzalan, Cholula, Atlixco, Chignahuapan, Zacatlán de las Manzanas,
          Huauchinango, Pahuatlán, Tlatlauquitepec, Huejotzingo, Tetela de Ocampo, Teziutlán y Xicotepec.
        </p>
      </section>

      <section className="contenedor">
        <Mapa titulo="Mapa del estado de Puebla" bbox={[-99.2, 17.8, -96.6, 20.9]} marcador={[19.04, -98.2]} />
      </section>
    </>
  );
}

export default Puebla;
