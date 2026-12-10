import { useCallback, useEffect, useState } from "react";
import { agregarACola, borrarLecturas, guardarLectura, leerGuardada, pedirSincronizacion } from "./cola";

// ---------- Errores con mensajes que se entiendan ----------
const SERVIDOR_APAGADO = "El servidor de XplorA está apagado o no responde en este momento. Inténtalo más tarde.";
const SIN_ACCESO = "No se pudo conectar con el servidor de XplorA. Inténtalo más tarde.";

// La API de XplorA siempre responde JSON. Si llega otra cosa (por ejemplo, el túnel privado
// redirige a la página de inicio de sesión de GitHub), la respuesta no viene de nuestro servidor.
const esDeXplora = (res) =>
  (res.headers.get("content-type") || "").includes("application/json") &&
  (!res.redirected || new URL(res.url).origin === window.location.origin);

// Convierte una respuesta con error en un Error con un mensaje claro para el usuario
async function errorDeRespuesta(res) {
  const cuerpo = await res.json().catch(() => null); // el túnel apagado responde HTML, no JSON
  let mensaje = cuerpo?.error;
  let sinServidor = false;
  if (!cuerpo && res.status < 500) {
    // Error que no viene de XplorA (p. ej. 401 del túnel cuando el puerto quedó privado)
    sinServidor = true;
    mensaje = SIN_ACCESO;
  }
  if (res.status >= 500 && (!mensaje || [502, 503, 504].includes(res.status))) {
    sinServidor = true;
    mensaje = cuerpo?.error === "Base de datos no disponible"
      ? "La base de datos de XplorA no está disponible en este momento. Inténtalo más tarde."
      : SERVIDOR_APAGADO;
  }
  const err = new Error(mensaje || "Algo salió mal. Inténtalo de nuevo.");
  err.status = res.status;
  err.sinServidor = sinServidor;
  return err;
}

// Cuando ni siquiera hay respuesta (sin internet o servidor inalcanzable)
function errorSinRespuesta() {
  const err = new Error(
    navigator.onLine ? "No se pudo conectar con el servidor de XplorA. Inténtalo más tarde." : "No tienes conexión a internet. Revisa tu conexión e inténtalo de nuevo."
  );
  err.sinServidor = true;
  return err;
}

// Caché en memoria: si dos páginas piden lo mismo seguido, solo se descarga una vez.
// Dura 1 minuto: después se vuelve a pedir, para ver lugares nuevos sin recargar la app.
const cache = new Map(); // url -> { promesa, hora }
const VIGENCIA_MS = 60 * 1000;

export function obtener(url) {
  const guardado = cache.get(url);
  if (guardado && Date.now() - guardado.hora < VIGENCIA_MS) return guardado.promesa;

  const promesa = fetch(url, { headers: { Accept: "application/json" } }).then(
    async (res) => {
      if (!res.ok) throw await errorDeRespuesta(res);
      if (!esDeXplora(res)) throw Object.assign(new Error(SIN_ACCESO), { sinServidor: true });
      return res.json();
    },
    () => {
      throw errorSinRespuesta();
    }
  );
  promesa.catch(() => cache.delete(url)); // si falla, se reintenta la próxima vez
  cache.set(url, { promesa, hora: Date.now() });
  return promesa;
}

// Al volver a la app (otra pestaña, app minimizada), los datos viejos se vuelven a pedir
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    for (const [url, g] of cache) if (Date.now() - g.hora >= VIGENCIA_MS) cache.delete(url);
    window.dispatchEvent(new Event("xplora:refrescar"));
  });
}

// Olvida una respuesta guardada en memoria (por ejemplo, después de agregar un lugar)
export function olvidar(url) {
  if (url) cache.delete(url);
  else cache.clear();
}

// Llamadas que mandan datos (login, formularios). Lanza un Error con el mensaje del servidor.
export async function enviar(url, datos, metodo = "POST") {
  let res;
  // FormData (formularios con archivos) se manda tal cual; lo demás como JSON
  const esFormulario = datos instanceof FormData;
  try {
    res = await fetch(url, {
      method: metodo,
      headers: esFormulario ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: datos === undefined ? undefined : esFormulario ? datos : JSON.stringify(datos),
    });
  } catch {
    throw errorSinRespuesta();
  }
  if (!res.ok) throw await errorDeRespuesta(res);
  if (!esDeXplora(res)) throw Object.assign(new Error(SIN_ACCESO), { sinServidor: true });
  return res.json().catch(() => null);
}

// ---------- Envíos que funcionan sin conexión ----------
// Igual que enviar(), pero si no hay internet (o el servidor no responde) lo guarda en el dispositivo
// y se manda solo cuando vuelve la conexión. Devuelve { enCola: true } en ese caso, o { enCola: false, respuesta }.
// Los errores de validación del servidor (datos incorrectos, sin permiso) sí se lanzan como siempre.
export async function enviarOGuardar(url, datos, metodo = "POST", opciones = {}) {
  try {
    return { enCola: false, respuesta: await enviar(url, datos, metodo) };
  } catch (err) {
    if (!err.sinServidor) throw err;
    await agregarACola(url, datos, metodo, opciones);
    return { enCola: true };
  }
}

export const MENSAJE_EN_COLA = "Sin conexión: lo guardamos en tu dispositivo y se enviará solo cuando vuelva la señal.";

// El service worker avisa cuando mandó la cola: se vuelven a pedir los datos que cambiaron
if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (e) => {
    // El service worker mostró una copia guardada y luego llegó del servidor algo distinto
    // (un lugar, pueblo o estado nuevo): se vuelve a pedir para que se vea sin recargar
    if (e.data?.tipo === "xplora-datos-nuevos") {
      olvidar(e.data.url);
      window.dispatchEvent(new Event("xplora:refrescar"));
      return;
    }
    if (e.data?.tipo !== "xplora-cola") return;
    const { enviados = [] } = e.data;
    if (enviados.length) {
      for (const item of enviados) {
        if (item.olvidar?.length) item.olvidar.forEach((u) => olvidar(u));
        else olvidar();
      }
      window.dispatchEvent(new CustomEvent("xplora:enviados", { detail: enviados }));
      window.dispatchEvent(new Event("xplora:refrescar"));
    }
    window.dispatchEvent(new Event("xplora:cola"));
  });
  window.addEventListener("online", () => pedirSincronizacion());
  pedirSincronizacion(); // por si quedó algo pendiente de la vez anterior
}

// Convierte los datos de un lugar (+ foto opcional) en un formulario multipart para enviar()
export function formularioLugar(datos, foto) {
  const fd = new FormData();
  for (const [k, valor] of Object.entries(datos)) {
    if (Array.isArray(valor)) valor.forEach((x) => fd.append(k, x));
    else if (valor !== undefined && valor !== null) fd.append(k, valor);
  }
  if (foto) {
    fd.append("imagen", foto.archivo);
    fd.append("nombre_imagen", foto.nombre);
  }
  return fd;
}

// ---------- Datos con sesión (paneles, opiniones) ----------
// Se guardan en memoria mientras dura la sesión: al volver a abrir un panel o una ventana de opiniones
// se muestra al instante lo último que se vio y se actualiza en segundo plano.
// También se guarda una copia en el dispositivo (IndexedDB) para poder abrir los paneles sin internet;
// se borra al cerrar o iniciar sesión.
const cacheSesion = new Map();
export const enCacheSesion = (url) => cacheSesion.get(url) ?? null;
export const guardarEnCacheSesion = (url, datos) => {
  cacheSesion.set(url, datos);
  guardarLectura(url, datos);
};
export const limpiarCacheSesion = () => {
  cacheSesion.clear();
  borrarLecturas();
};

// Lo último guardado en el dispositivo (para cuando no hay conexión)
export async function copiaGuardada(url) {
  const datos = await leerGuardada(url);
  if (datos) cacheSesion.set(url, datos);
  return datos;
}

// Descarga y guarda (por ejemplo, el catálogo justo después de iniciar sesión)
export function precargar(url) {
  return leer(url).then((d) => {
    guardarEnCacheSesion(url, d);
    return d;
  }).catch(() => null);
}

// Hook: { datos, error, cargando, recargar }. Muestra lo guardado y pide datos frescos.
export function useLeer(url) {
  const [estado, setEstado] = useState(() => ({ url, datos: enCacheSesion(url), error: null }));
  const [vuelta, setVuelta] = useState(0);

  // Al volver a la app o al enviarse la cola, se piden datos frescos
  useEffect(() => {
    const refrescar = () => setVuelta((n) => n + 1);
    window.addEventListener("xplora:refrescar", refrescar);
    return () => window.removeEventListener("xplora:refrescar", refrescar);
  }, []);

  useEffect(() => {
    if (!url) return;
    let vigente = true;
    leer(url).then(
      (datos) => {
        guardarEnCacheSesion(url, datos);
        if (vigente) setEstado({ url, datos, error: null });
      },
      // Si falla pero ya hay algo que mostrar, se conserva; sin conexión se usa la copia del dispositivo
      async (error) => {
        const guardada = enCacheSesion(url) || (error.sinServidor ? await copiaGuardada(url) : null);
        if (vigente) setEstado((prev) => (prev.url === url && prev.datos ? prev : { url, datos: guardada, error: guardada ? null : error }));
      }
    );
    return () => {
      vigente = false;
    };
  }, [url, vuelta]);

  const recargar = useCallback(() => setVuelta((n) => n + 1), []);
  const datos = estado.url === url ? estado.datos : enCacheSesion(url);
  const error = estado.url === url && !datos ? estado.error : null;
  return { datos, error, cargando: !datos && !error, recargar };
}

// Lectura que necesita sesión
export async function leer(url) {
  let res;
  try {
    res = await fetch(url, { headers: { Accept: "application/json" }, credentials: "same-origin" });
  } catch {
    throw errorSinRespuesta();
  }
  if (!res.ok) throw await errorDeRespuesta(res);
  if (!esDeXplora(res)) throw Object.assign(new Error(SIN_ACCESO), { sinServidor: true });
  return res.json();
}

// Hook para usar la API en un componente: { datos, error, cargando }
export function useApi(url) {
  const [estado, setEstado] = useState({ url: null, datos: null, error: null });
  const [vuelta, setVuelta] = useState(0); // sube al volver a la app para pedir datos frescos

  useEffect(() => {
    const refrescar = () => setVuelta((n) => n + 1);
    window.addEventListener("xplora:refrescar", refrescar);
    return () => window.removeEventListener("xplora:refrescar", refrescar);
  }, []);

  useEffect(() => {
    let vigente = true;
    obtener(url).then(
      (datos) => vigente && setEstado({ url, datos, error: null }),
      // Si al refrescar falla (por ejemplo, sin conexión), se conservan los datos que ya se ven
      (error) => vigente && setEstado((prev) => (prev.url === url && prev.datos ? prev : { url, datos: null, error }))
    );
    return () => {
      vigente = false;
    };
  }, [url, vuelta]);

  const listo = estado.url === url;
  return { datos: listo ? estado.datos : null, error: listo ? estado.error : null, cargando: !listo };
}
