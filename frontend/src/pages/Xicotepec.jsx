import Hero from "../components/Hero";
import Tarjeta from "../components/Tarjeta";
import Mapa from "../components/Mapa";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API } from "../data/sitio";

function Xicotepec() {
  const { datos, error, cargando } = useApi(API.destino("xicotepec"));
  if (cargando) return <Cargando />;
  if (error) return <ErrorCarga error={error} />;

  const { destino, categorias } = datos;
  return (
    <>
      <Hero
        imagen={destino.imagen_portada}
        titulo="Xicotepec"
        descripcion="Xicotepec destaca por sus montañas y su tradición cafetalera, siendo uno de los principales productores de café de Puebla. Su plaza principal ofrece cafeterías donde disfrutar de esta bebida tradicional."
      />

      <section className="contenedor" aria-label="Categorías">
        <div className="grid-categorias">
          {categorias.map((c, i) => (
            <Tarjeta
              key={c.slug}
              nombre={c.nombre}
              imagen={c.imagen}
              ruta={`/destinos/${destino.slug}/${c.slug}`}
              className={i >= 3 ? "ancha" : ""}
            />
          ))}
        </div>
      </section>

      <section className="contenedor acerca-de" aria-labelledby="t-acerca">
        <h2 id="t-acerca">Acerca de Xicotepec</h2>
        <p>
          Enclavado entre las montañas de la Sierra Norte de Puebla, Xicotepec de Juárez es un destino que cautiva por su
          riqueza natural, sus tradiciones y la calidez de su gente. Reconocido como Pueblo Mágico, este rincón poblano
          combina paisajes montañosos, exuberante vegetación, historia y una identidad cultural que se descubre en cada
          uno de sus rincones. Sus calles, rodeadas de vegetación y arquitectura tradicional, invitan a recorrer un lugar
          donde las costumbres siguen vivas. Su tradición cafetalera es parte fundamental de su identidad, ofreciendo
          aromas y sabores que reflejan la esencia de la región. Entre sus atractivos destacan la monumental Virgen de
          Guadalupe, el Centro Ceremonial Xochipila, sus miradores y sus impresionantes paisajes naturales.
        </p>
        <p>
          Xicotepec es un lugar para conectar con la naturaleza, conocer las raíces de la Sierra Norte y disfrutar de la
          hospitalidad de una comunidad que recibe a sus visitantes con los brazos abiertos. Un destino lleno de historia,
          cultura y experiencias que esperan ser descubiertas.
        </p>
      </section>

      <section className="contenedor">
        <Mapa titulo="Mapa de Xicotepec de Juárez" bbox={[-98.02, 20.24, -97.9, 20.33]} marcador={[20.2765, -97.9611]} />
      </section>
    </>
  );
}

export default Xicotepec;
