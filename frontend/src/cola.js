// Cola de envíos sin conexión (offline-first).
// Si no hay internet (o el servidor no responde), lo que el usuario envía se guarda en el dispositivo
// (IndexedDB) y el service worker lo manda solo cuando vuelve la conexión.
// También guarda la última copia de los datos con sesión (paneles, opiniones) para verlos sin internet.
// El service worker (public/sw.js) abre la misma base: si cambias el nombre o la versión, cámbialo también allá.

const BD = "xplora-offline";
const VERSION_BD = 1;
const COLA = "cola";
const LECTURAS = "lecturas";
const ETIQUETA_SYNC = "xplora-cola";

let abierta = null;
function abrir() {
  if (abierta) return abierta;
  abierta = new Promise((resolver, rechazar) => {
    const pet = indexedDB.open(BD, VERSION_BD);
    pet.onupgradeneeded = () => {
      const db = pet.result;
      if (!db.objectStoreNames.contains(COLA)) db.createObjectStore(COLA, { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains(LECTURAS)) db.createObjectStore(LECTURAS, { keyPath: "url" });
    };
    pet.onsuccess = () => resolver(pet.result);
    pet.onerror = () => rechazar(pet.error);
  });
  abierta.catch(() => (abierta = null));
  return abierta;
}

async function tx(almacen, modo, accion) {
  const db = await abrir();
  return new Promise((resolver, rechazar) => {
    const t = db.transaction(almacen, modo);
    const pet = accion(t.objectStore(almacen));
    t.oncomplete = () => resolver(pet?.result);
    t.onerror = () => rechazar(t.error);
    t.onabort = () => rechazar(t.error);
  });
}

// ---------- Usuario actual (el que recuerda Sesion.jsx) ----------
function idUsuarioActual() {
  try {
    return JSON.parse(localStorage.getItem("xplora-usuario") || "null")?.id ?? null;
  } catch {
    return null;
  }
}

// ---------- Cola ----------
// FormData no se puede guardar tal cual en IndexedDB: se guarda como lista de [campo, valor]
// (los archivos/fotos sí se pueden guardar dentro).
const aEntradas = (fd) => [...fd.entries()];

/**
 * Guarda un envío en la cola.
 * opciones.clave: si ya hay uno pendiente con la misma clave, se reemplaza (p. ej. la opinión de un lugar).
 * opciones.olvidar: URLs de datos que hay que volver a pedir cuando se envíe.
 */
export async function agregarACola(url, datos, metodo, { descripcion, clave, olvidar = [] } = {}) {
  const esFormulario = datos instanceof FormData;
  const item = {
    url,
    metodo,
    tipo: datos === undefined ? "vacio" : esFormulario ? "formulario" : "json",
    cuerpo: datos === undefined ? null : esFormulario ? aEntradas(datos) : datos,
    descripcion,
    clave: clave || null,
    olvidar,
    idUsuario: idUsuarioActual(),
    fecha: Date.now(),
    estado: "pendiente",
    error: null,
  };
  if (clave) {
    const repetidos = (await listarCola()).filter((x) => x.clave === clave && x.idUsuario === item.idUsuario);
    for (const r of repetidos) await tx(COLA, "readwrite", (s) => s.delete(r.id));
  }
  await tx(COLA, "readwrite", (s) => s.add(item));
  avisarCambio();
  pedirSincronizacion();
}

export const listarCola = () => tx(COLA, "readonly", (s) => s.getAll()).catch(() => []);

// Lo pendiente del usuario que tiene la sesión en este dispositivo
export async function colaDelUsuario() {
  const id = idUsuarioActual();
  return (await listarCola()).filter((x) => x.idUsuario === id);
}

export async function pendientePorClave(clave) {
  return (await colaDelUsuario()).find((x) => x.clave === clave) || null;
}

export async function descartar(id) {
  await tx(COLA, "readwrite", (s) => s.delete(id));
  avisarCambio();
}

// Vuelve a intentar uno que había fallado
export async function reintentar(id) {
  await tx(COLA, "readwrite", (s) => {
    const pet = s.get(id);
    pet.onsuccess = () => pet.result && s.put({ ...pet.result, estado: "pendiente", error: null });
    return pet;
  });
  avisarCambio();
  pedirSincronizacion();
}

const avisarCambio = () => window.dispatchEvent(new Event("xplora:cola"));

// Pide al service worker que mande la cola. Con Background Sync (Chrome/Android) se manda aunque
// la app esté cerrada; si no existe (iPhone, Firefox), se manda al volver la conexión con la app abierta.
export async function pedirSincronizacion() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    if (reg.sync) await reg.sync.register(ETIQUETA_SYNC).catch(() => {});
    if (navigator.onLine) reg.active?.postMessage("procesar-cola");
  } catch {
    /* sin service worker: se intentará después */
  }
}

// ---------- Copias de datos con sesión ----------
export function guardarLectura(url, datos) {
  tx(LECTURAS, "readwrite", (s) => s.put({ url, datos, idUsuario: idUsuarioActual(), fecha: Date.now() })).catch(() => {});
}

export async function leerGuardada(url) {
  try {
    const fila = await tx(LECTURAS, "readonly", (s) => s.get(url));
    return fila && fila.idUsuario === idUsuarioActual() ? fila.datos : null;
  } catch {
    return null;
  }
}

export const borrarLecturas = () => tx(LECTURAS, "readwrite", (s) => s.clear()).catch(() => {});
