import { Link } from "react-router-dom";

// Tarjeta con imagen y nombre superpuesto (destinos, estados, pueblos, categorías)
function Tarjeta({ nombre, subtitulo, imagen, ruta, className = "" }) {
  const contenido = (
    <article className={`tarjeta ${className}`}>
      <img src={imagen} alt="" loading="lazy" />
      <div className="tarjeta-overlay">
        <h3>{nombre}</h3>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {!ruta && <span className="tarjeta-pronto">Próximamente</span>}
    </article>
  );

  return ruta ? (
    <Link to={ruta} className="tarjeta-link" aria-label={subtitulo ? `${nombre}, ${subtitulo}` : nombre}>
      {contenido}
    </Link>
  ) : (
    <div className="tarjeta-link sin-ruta">{contenido}</div>
  );
}

export default Tarjeta;
