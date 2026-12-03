import { useState } from "react";
import Mapa from "./Mapa";

/**
 * Ubicación en el mapa de un estado o pueblo (latitud y longitud), con tres formas de llenarla:
 *  1. "Buscar automáticamente": busca el nombre en OpenStreetMap (gratis, sin cuenta).
 *  2. Pegar un enlace de Google Maps (o unas coordenadas "19.04, -98.20").
 *  3. Escribir los números a mano.
 * Muestra una vista previa del mapa. Los campos se llaman "latitud" y "longitud" para el formulario.
 * Es opcional: sin coordenadas, la página simplemente no muestra mapa.
 */

// Saca las coordenadas de un enlace de Google Maps o de un texto "lat, lon"
function coordenadasDeTexto(texto) {
  const t = decodeURIComponent(String(texto || "").trim());
  const patrones = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, // ubicación exacta de un lugar marcado
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/, // centro del mapa en la dirección
    /[?&](?:q|query|ll|center|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/, // "19.04, -98.20"
  ];
  for (const p of patrones) {
    const m = t.match(p);
    if (m) {
      const lat = Number(m[1]);
      const lon = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
    }
  }
  return null;
}

const redondear = (n) => String(Math.round(n * 1e6) / 1e6);

function UbicacionMapa({ latitudInicial, longitudInicial, nivel, obtenerConsulta, onError }) {
  const [lat, setLat] = useState(latitudInicial ?? "");
  const [lon, setLon] = useState(longitudInicial ?? "");
  const [enlace, setEnlace] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");

  const poner = (la, lo, texto) => {
    setLat(redondear(la));
    setLon(redondear(lo));
    setAviso(texto);
    onError?.("");
  };

  const buscar = async () => {
    const consulta = obtenerConsulta?.();
    if (!consulta?.trim()) return onError?.("Escribe primero el nombre para poder buscarlo en el mapa.");
    setBuscando(true);
    setAviso("");
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&accept-language=es&q=${encodeURIComponent(consulta)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      const [r] = await res.json();
      if (!r) {
        onError?.(`No encontramos "${consulta}" en el mapa. Prueba pegando un enlace de Google Maps.`);
      } else {
        poner(Number(r.lat), Number(r.lon), `Encontrado: ${r.display_name}. Revisa en la vista previa que sea el lugar correcto.`);
      }
    } catch {
      onError?.("No se pudo buscar en el mapa (¿sin internet?). Prueba pegando un enlace de Google Maps.");
    } finally {
      setBuscando(false);
    }
  };

  const pegar = (texto) => {
    setEnlace(texto);
    if (!texto.trim()) return;
    if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(texto)) {
      onError?.("Ese es un enlace corto. Ábrelo en el navegador y copia la dirección completa que aparece arriba (la que tiene números con @).");
      return;
    }
    const c = coordenadasDeTexto(texto);
    if (c) poner(c.lat, c.lon, "Listo: tomamos las coordenadas del enlace.");
    else onError?.("No encontramos coordenadas en ese enlace. Copia la dirección completa de Google Maps (la que tiene @ y números).");
  };

  const quitar = () => {
    setLat("");
    setLon("");
    setEnlace("");
    setAviso("Se quitó la ubicación: la página se mostrará sin mapa.");
  };

  const latNum = lat === "" ? null : Number(lat);
  const lonNum = lon === "" ? null : Number(lon);
  const valido = Number.isFinite(latNum) && Number.isFinite(lonNum) && latNum !== null && lonNum !== null;

  return (
    <fieldset className="grupo-foto ubicacion-mapa">
      <legend>Ubicación en el mapa (opcional)</legend>
      <div className="foto-campos">
        <small>Sin ubicación, la página funciona igual pero sin mapa.</small>

        <div className="propuesta-acciones">
          <button type="button" className="boton-secundario" onClick={buscar} disabled={buscando}>
            {buscando ? "Buscando…" : "📍 Buscar automáticamente"}
          </button>
          {(lat !== "" || lon !== "") && (
            <button type="button" className="enlace" onClick={quitar}>Quitar ubicación</button>
          )}
        </div>

        <label>
          O pega un enlace de Google Maps
          <input
            value={enlace}
            onChange={(e) => pegar(e.target.value)}
            placeholder="https://www.google.com/maps/place/…/@19.04,-98.20,13z"
            inputMode="url"
          />
        </label>

        <div className="fila-campos">
          <label>
            Latitud
            <input name="latitud" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Ej. 19.04" />
          </label>
          <label>
            Longitud
            <input name="longitud" inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} placeholder="Ej. -98.20" />
          </label>
        </div>

        {aviso && <p className="form-ok" role="status">{aviso}</p>}
        {valido && (
          <div className="mapa-previa">
            <Mapa titulo="Vista previa de la ubicación" latitud={latNum} longitud={lonNum} nivel={nivel} />
          </div>
        )}
      </div>
    </fieldset>
  );
}

export default UbicacionMapa;
