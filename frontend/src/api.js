import { useEffect, useState } from "react";

// Caché en memoria: si dos páginas piden lo mismo, solo se descarga una vez por visita
const cache = new Map();

export function obtener(url) {
  if (!cache.has(url)) {
    const p = fetch(url, { headers: { Accept: "application/json" } }).then(async (res) => {
      if (!res.ok) {
        const err = new Error((await res.json().catch(() => null))?.error || `Error ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
    p.catch(() => cache.delete(url)); // si falla, se reintenta la próxima vez
    cache.set(url, p);
  }
  return cache.get(url);
}

// Hook para usar la API en un componente: { datos, error, cargando }
export function useApi(url) {
  const [estado, setEstado] = useState({ url: null, datos: null, error: null });

  useEffect(() => {
    let vigente = true;
    obtener(url).then(
      (datos) => vigente && setEstado({ url, datos, error: null }),
      (error) => vigente && setEstado({ url, datos: null, error })
    );
    return () => {
      vigente = false;
    };
  }, [url]);

  const listo = estado.url === url;
  return { datos: listo ? estado.datos : null, error: listo ? estado.error : null, cargando: !listo };
}
