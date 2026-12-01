import { useEffect, useState } from "react";

// Qué tanto se ve alrededor del punto central (en grados)
const ALCANCE = {
  estado: { lat: 1.55, lon: 1.3 },
  destino: { lat: 0.045, lon: 0.06 },
};

// Mapa embebido de OpenStreetMap. Sin conexión muestra un aviso en su lugar.
function Mapa({ titulo, latitud, longitud, nivel = "destino" }) {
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

  if (latitud == null || longitud == null) return null;

  const a = ALCANCE[nivel];
  const bbox = [longitud - a.lon, latitud - a.lat, longitud + a.lon, latitud + a.lat].map((n) => n.toFixed(4));
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox.join("%2C")}&layer=mapnik&marker=${latitud}%2C${longitud}`;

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
