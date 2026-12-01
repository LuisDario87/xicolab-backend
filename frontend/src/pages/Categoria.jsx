import { NavLink, Navigate, useParams } from "react-router-dom";
import Bloques from "../components/Bloques";
import { categorias } from "../data/sitio";

function Categoria() {
  const { categoria, sub } = useParams();
  const cat = categorias.find((c) => c.slug === categoria);
  if (!cat) return <Navigate to="/destinos/xicotepec" replace />;

  const actual = cat.subcategorias.find((s) => s.slug === sub);
  if (!actual) return <Navigate to={`/destinos/xicotepec/${cat.slug}/${cat.subcategorias[0].slug}`} replace />;

  return (
    <>
      <section className="hero hero-categoria" style={{ "--hero-img": `url(${cat.hero})` }}>
        <div className="hero-content">
          <h1>{cat.titulo}</h1>
          <p className="hero-subtitulo">Xicotepec</p>
        </div>
        <nav className="subnav" aria-label={`Secciones de ${cat.titulo}`}>
          {cat.subcategorias.map((s) => (
            <NavLink key={s.slug} to={`/destinos/xicotepec/${cat.slug}/${s.slug}`} title={s.titulo}>
              {s.icono && <span className="subnav-icono" style={{ "--icono": `url(${s.icono})` }} aria-hidden="true" />}
              <span>{s.titulo}</span>
            </NavLink>
          ))}
        </nav>
      </section>

      <div className="contenedor categoria">
        <h2 className="titulo-seccion">{actual.seccion}</h2>
        {actual.intro && <p className="parrafo pre">{actual.intro}</p>}
        <Bloques key={actual.slug} bloques={actual.bloques} />
      </div>
    </>
  );
}

export default Categoria;
