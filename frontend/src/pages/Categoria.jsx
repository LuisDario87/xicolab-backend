import { NavLink, Navigate, useParams } from "react-router-dom";
import Atractivos from "../components/Atractivos";
import { Cargando, ErrorCarga } from "../components/Estado";
import { useApi } from "../api";
import { API } from "../data/sitio";

function Categoria() {
  const { categoria, sub } = useParams();
  const destinoSlug = "xicotepec";
  const { datos, error, cargando } = useApi(API.destino(destinoSlug));
  if (cargando) return <Cargando />;
  if (error) return <ErrorCarga error={error} />;

  const { destino, categorias, accesibilidad } = datos;
  const base = `/destinos/${destino.slug}`;
  const cat = categorias.find((c) => c.slug === categoria);
  if (!cat) return <Navigate to={base} replace />;

  const actual = cat.subcategorias.find((s) => s.slug === sub);
  if (!actual) return <Navigate to={`${base}/${cat.slug}/${cat.subcategorias[0].slug}`} replace />;

  return (
    <>
      <section className="hero hero-categoria" style={{ "--hero-img": `url(${cat.imagen_portada})` }}>
        <div className="hero-content">
          <h1>{cat.nombre}</h1>
          <p className="hero-subtitulo">Xicotepec</p>
        </div>
        <nav className="subnav" aria-label={`Secciones de ${cat.nombre}`}>
          {cat.subcategorias.map((s) => (
            <NavLink key={s.slug} to={`${base}/${cat.slug}/${s.slug}`} title={s.nombre}>
              {s.icono && <span className="subnav-icono" style={{ "--icono": `url(${s.icono})` }} aria-hidden="true" />}
              <span>{s.nombre}</span>
            </NavLink>
          ))}
        </nav>
      </section>

      <div className="contenedor categoria">
        <h2 className="titulo-seccion">{actual.titulo_seccion || actual.nombre}</h2>
        {actual.introduccion && <p className="parrafo pre">{actual.introduccion}</p>}
        {actual.galeria.length > 0 && (
          <div className="galeria">
            {actual.galeria.map((src) => (
              <img key={src} src={src} alt="" loading="lazy" />
            ))}
          </div>
        )}
        {actual.atractivos.length === 0 ? (
          <p className="parrafo">Muy pronto agregaremos lugares en esta sección.</p>
        ) : (
          <Atractivos
            key={actual.slug}
            plantilla={cat.plantilla}
            atractivos={actual.atractivos}
            etiqueta={actual.nombre}
            accesibilidad={accesibilidad}
            destino={destino.nombre}
          />
        )}
      </div>
    </>
  );
}

export default Categoria;
