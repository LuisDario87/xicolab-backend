import { useEffect, useState } from "react";

// Mapa embebido de OpenStreetMap. Sin conexión muestra un aviso en su lugar.
function Mapa({ titulo, bbox, marcador }) {
  const [enLinea, setEnLinea] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox.join("%2C")}&layer=mapnik&marker=${marcador.join("%2C")}`;

  return (
    <div className="mapa">
      {enLinea ? (
        <iframe title={titulo} src={src} loading="lazy" />
      ) : (
        <p className="mapa-offline">El mapa necesita conexión a internet.</p>
      )}
    </div>
  );
}

export default Mapa;
