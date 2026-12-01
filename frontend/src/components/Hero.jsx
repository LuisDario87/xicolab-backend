function Hero({ imagen, titulo, subtitulo, descripcion, centrado = false, children, className = "" }) {
  return (
    <section className={`hero ${centrado ? "hero-centrado" : ""} ${className}`} style={{ "--hero-img": `url(${imagen})` }}>
      <div className="hero-content">
        <h1>{titulo}</h1>
        {subtitulo && <p className="hero-subtitulo">{subtitulo}</p>}
        {descripcion && <p className="hero-descripcion">{descripcion}</p>}
        {children}
      </div>
    </section>
  );
}

export default Hero;
