// Convierte un texto con párrafos separados por línea en blanco en varios <p>
function Parrafos({ texto }) {
  if (!texto) return null;
  return texto
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
    .map((p, i) => (
      <p key={i} className="pre">
        {p.trim()}
      </p>
    ));
}

export default Parrafos;
