import { Link } from "react-router-dom";

// Fotos del propio sitio: el servidor las entrega reducidas con ?w= (src/app.js, "Miniaturas")
const propia = (url) => typeof url === "string" && /^\/(img|images)\/[\w\-/]+\.(webp|png|jpe?g)$/.test(url);

// Tarjeta con imagen y nombre superpuesto (destinos, estados, pueblos, categorías)
// tamanos: ancho con el que se ve la tarjeta, para que el navegador elija la miniatura justa
function Tarjeta({ nombre, subtitulo, imagen, ruta, className = "", tamanos = "(max-width: 760px) 50vw, 25vw" }) {
  const contenido = (
    <article className={`tarjeta ${className}`}>
      {propia(imagen) ? (
        <img src={`${imagen}?w=400`} srcSet={`${imagen}?w=400 400w, ${imagen}?w=800 800w`} sizes={tamanos} alt="" loading="lazy" />
      ) : (
        <img src={imagen} alt="" loading="lazy" />
      )}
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
