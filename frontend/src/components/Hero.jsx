import { Link } from "react-router-dom";

// volver = { ruta, texto }: botón "‹ texto" para regresar a la página anterior (igual que en las categorías)
function Hero({ imagen, titulo, subtitulo, descripcion, volver, centrado = false, children, className = "" }) {
  return (
    <section className={`hero ${centrado ? "hero-centrado" : ""} ${className}`} style={{ "--hero-img": `url(${imagen})` }}>
      <div className="hero-content">
        <h1>{titulo}</h1>
        {subtitulo && <p className="hero-subtitulo">{subtitulo}</p>}
        {volver && (
          <p className="hero-subtitulo">
            <Link to={volver.ruta} className="hero-subtitulo-enlace" title={`Volver a ${volver.texto}`}>
              <span className="flecha" aria-hidden="true">‹</span>
              {volver.texto}
            </Link>
          </p>
        )}
        {descripcion && <p className="hero-descripcion">{descripcion}</p>}
        {children}
      </div>
    </section>
  );
}

export default Hero;
