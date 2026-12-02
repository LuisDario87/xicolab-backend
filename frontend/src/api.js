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

// Olvida una respuesta guardada en memoria (por ejemplo, después de agregar un lugar)
export function olvidar(url) {
  if (url) cache.delete(url);
  else cache.clear();
}

// Llamadas que mandan datos (login, formularios). Lanza un Error con el mensaje del servidor.
export async function enviar(url, datos, metodo = "POST") {
  let res;
  try {
    res = await fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: datos === undefined ? undefined : JSON.stringify(datos),
    });
  } catch {
    throw new Error("No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.");
  }
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(cuerpo?.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return cuerpo;
}

// Lectura que necesita sesión (no se guarda en la caché en memoria)
export async function leer(url) {
  const res = await fetch(url, { headers: { Accept: "application/json" }, credentials: "same-origin" });
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(cuerpo?.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return cuerpo;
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
