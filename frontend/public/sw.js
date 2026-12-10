/* Service worker de XplorA
 * - Al instalarse descarga la app (HTML, JS, CSS), los datos de la API y todas sus imágenes,
 *   para que funcione sin conexión desde la primera visita.
 * - Estrategias de caché según el tipo de recurso:
 *   · Network First (red primero): páginas y API de contenido. Datos frescos; sin conexión
 *     (o si la red tarda más de 3 s), la copia guardada.
 *   · Cache First (caché primero): archivos cuyo nombre cambia cuando cambia su contenido
 *     (/assets de Vite, fotos /img con código en el nombre). Nunca cambian: no hace falta pedirlos.
 *   · Stale-While-Revalidate: archivos que conservan su nombre aunque se actualicen
 *     (/images de estados y destinos, íconos, capturas, manifest). Se muestra al instante lo
 *     guardado y, en segundo plano, se pide la versión nueva para la próxima vez.
 * - Mantiene los datos al día: al abrir la app con internet vuelve a descargar estados y
 *   destinos en segundo plano, como máximo cada 3 horas (ver "Datos al día").
 * - Nunca guarda rutas privadas de la API (inicio de sesión, administración).
 * - Manda la cola de envíos hechos sin conexión cuando vuelve la red (ver "Cola de envíos").
 * Cambia VERSION cuando quieras forzar que los usuarios descarguen todo de nuevo.
 */
const VERSION = "xplora-v13";
const STALE_WHILE_REVALIDATE = /^\/(images|icons|screenshots)\/|^\/manifest\.json$/;
const BASE = ["/", "/index.html", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];
const API_PUBLICA = /^\/api\/v1\/(estados|destinos)(\/[\w-]+)?$/;
const RE_IMAGEN = /\/(?:img|images|assets)\/[\w\-/.]+\.(?:webp|png|jpe?g|svg)/g;

async function descubrirArchivos() {
  const archivos = new Set();
  const imagenes = new Set();
  const buscarImagenes = (texto) => {
    for (const m of texto.matchAll(RE_IMAGEN)) imagenes.add(m[0]);
  };

  // 1. La app: index.html -> bundles JS/CSS -> imágenes de la interfaz
  const html = await (await fetch("/index.html", { cache: "no-store" })).text();
  const assets = [...html.matchAll(/\/assets\/[^"'\s)]+/g)].map((m) => m[0]);
  assets.forEach((a) => archivos.add(a));
  for (const js of assets.filter((a) => a.endsWith(".js"))) buscarImagenes(await (await fetch(js)).text());

  // 2. Los datos
  const datos = await descubrirDatos();
  datos.archivos.forEach((a) => archivos.add(a));
  datos.imagenes.forEach((i) => imagenes.add(i));
  return { archivos: [...archivos], imagenes: [...imagenes] };
}

// La lista de estados y destinos y la página de CADA uno (también los que aún no tienen portal),
// con sus categorías, lugares e imágenes: así cualquier apartado abre sin conexión sin haberlo
// visitado antes. Se usa al instalarse y, después, para refrescar los datos en segundo plano.
async function descubrirDatos() {
  const archivos = [];
  const imagenes = new Set();
  const buscarImagenes = (texto) => {
    for (const m of texto.matchAll(RE_IMAGEN)) imagenes.add(m[0]);
  };
  const api = ["/api/v1/estados", "/api/v1/destinos"];
  const todos = async (lista, ruta) => {
    try {
      const filas = await (await fetch(lista, { cache: "no-store" })).json();
      filas.forEach((f) => api.push(`${ruta}/${f.slug}`));
    } catch {
      /* sin API: se guardará cuando el usuario navegue */
    }
  };
  await todos("/api/v1/estados", "/api/v1/estados");
  await todos("/api/v1/destinos", "/api/v1/destinos");
  // De 6 en 6: más rápido que uno por uno, sin saturar al servidor
  for (let i = 0; i < api.length; i += 6) {
    await Promise.all(
      api.slice(i, i + 6).map(async (url) => {
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (res.ok) {
            buscarImagenes(await res.clone().text());
            archivos.push({ url, res });
          }
        } catch {
          /* se ignora y se intenta al navegar */
        }
      })
    );
  }
  return { archivos, imagenes: [...imagenes] };
}

// Cuándo se descargaron los datos por última vez (se guarda en la caché para que sobreviva
// aunque el navegador apague el service worker)
const MARCA_DATOS = "/__xplora/datos-descargados";
const marcarDatos = (cache) => cache.put(MARCA_DATOS, new Response(String(Date.now())));

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // "reload": directo del servidor, sin copias viejas del navegador (así el manifest nuevo llega)
      await cache.addAll(BASE.map((url) => new Request(url, { cache: "reload" })));
      const { archivos, imagenes } = await descubrirArchivos();
      for (const a of archivos) {
        if (typeof a === "string") await cache.add(a);
        else await cache.put(a.url, a.res);
      }
      // Imágenes una por una para que una falla no cancele todo
      await Promise.all(imagenes.map((url) => cache.add(url).catch(() => {})));
      await marcarDatos(cache);
      await self.skipWaiting();
    })()
  );
});

// ---------- Datos al día en segundo plano ----------
// Al abrir la app con internet, vuelve a descargar todos los estados y destinos (como al
// instalarse). Así un pueblo, estado o lugar agregado desde el panel de administrador llega
// solo al teléfono y abre sin conexión aunque nunca se haya visitado.
// Para no gastar datos, como máximo una vez cada 3 horas, y solo baja las imágenes que falten.
const REFRESCAR_CADA_MS = 3 * 60 * 60 * 1000;
let refrescando = null;

async function refrescarDatos() {
  const cache = await caches.open(VERSION);
  const marca = await cache.match(MARCA_DATOS);
  const ultima = marca ? Number(await marca.text()) : 0;
  if (Date.now() - ultima < REFRESCAR_CADA_MS) return;
  const { archivos, imagenes } = await descubrirDatos();
  if (!archivos.length) return; // sin conexión o el servidor no respondió: se intenta la próxima vez
  let cambio = false;
  for (const a of archivos) {
    const antes = await cache.match(a.url);
    if (!antes || (await antes.text()) !== (await a.res.clone().text())) cambio = true;
    await cache.put(a.url, a.res);
  }
  if (cambio) await avisarClientes({ tipo: "xplora-datos-nuevos" }); // la pantalla abierta se pone al día
  await Promise.all(
    imagenes.map(async (url) => {
      if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url).catch(() => {});
    })
  );
  await marcarDatos(cache);
}

self.addEventListener("message", (event) => {
  if (event.data !== "refrescar-datos") return;
  if (!refrescando) refrescando = refrescarDatos().catch(() => {}).finally(() => (refrescando = null));
  event.waitUntil(refrescando);
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Un error 5xx (servidor apagado detrás del túnel: 502, MySQL caído: 503...) se trata
// igual que no tener conexión: se usa la copia guardada si existe.
const errorDelServidor = (res) => res.status >= 500;
// Respuesta que no es de XplorA: el túnel privado redirige a la página de inicio de sesión de GitHub
// (o responde 401/403 sin JSON). Se trata igual que no tener conexión y no se guarda.
const ajena = (res) => res.redirected && new URL(res.url).origin !== self.location.origin;
const esJson = (res) => (res.headers.get("content-type") || "").includes("application/json");

// Si la red tarda más que esto y ya hay una copia guardada, se muestra la copia.
// La petición sigue en segundo plano y, si llega bien, actualiza la copia para la próxima vez.
const LIMITE_MS = 3000;
// Si el servidor acaba de fallar o tardar, durante este tiempo se usa directo lo guardado
// (así no se espera de nuevo en cada petición de la misma pantalla)
const RECORDAR_FALLA_MS = 30000;
let ultimaFalla = 0;
const marcarFalla = () => (ultimaFalla = Date.now());
const servidorConProblemas = () => Date.now() - ultimaFalla < RECORDAR_FALLA_MS;

async function conLimite(event, red, clave) {
  const copia = await caches.match(clave);
  if (!copia) return red; // nada guardado: hay que esperar a la red
  const textoCopia = copia.clone().text();
  let gano = null; // "red" o "copia": qué recibió la página

  // Si la página recibió la copia y la red trae algo distinto (por ejemplo, un lugar nuevo
  // agregado desde el panel), se avisa a la app para que vuelva a pedir y se vea al momento
  event.waitUntil(
    red
      .then(async (res) => {
        if (gano !== "copia" || !res?.ok || !esJson(res) || !clave.startsWith("/api/")) return;
        if ((await res.clone().text()) !== (await textoCopia)) await avisarClientes({ tipo: "xplora-datos-nuevos", url: clave });
      })
      .catch(() => {})
  );
  if (servidorConProblemas()) {
    gano = "copia";
    return copia;
  }
  const espera = new Promise((resolver) =>
    setTimeout(() => {
      if (gano) return;
      gano = "copia";
      marcarFalla();
      resolver(copia);
    }, LIMITE_MS)
  );
  return Promise.race([
    red.then((res) => {
      gano = gano || "red";
      return res;
    }),
    espera,
  ]);
}

// Red primero; si no hay red o el servidor falla, lo guardado
function redPrimero(request, claveCache) {
  const clave = claveCache || request;
  return fetch(request)
    .then(async (res) => {
      const nuestra = !ajena(res) && esJson(res);
      if (res.ok && nuestra) {
        ultimaFalla = 0; // el servidor volvió
        // Se espera a guardarla: así, si la app vuelve a pedir enseguida, ya recibe la nueva
        await (await caches.open(VERSION)).put(clave, res.clone());
        return res;
      }
      if (!nuestra || errorDelServidor(res)) {
        marcarFalla();
        return (await caches.match(clave)) || res;
      }
      return res; // 404 y similares: respuesta real del servidor
    })
    .catch(async () => {
      marcarFalla();
      return (await caches.match(clave)) || Response.error();
    });
}

// Páginas: red primero, pero solo se guarda si de verdad es la app
// (no la página de aviso del túnel ni una página de error)
async function navegar(request) {
  const guardada = () => caches.match("/index.html");
  try {
    const res = await fetch(request);
    if (errorDelServidor(res) || ajena(res) || res.status === 401) {
      marcarFalla();
      return (await guardada()) || res;
    }
    if (res.ok) ultimaFalla = 0;
    if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) {
      const html = await res.clone().text();
      if (html.includes('id="root"')) {
        const copia = new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        caches.open(VERSION).then((c) => c.put("/index.html", copia));
      }
    }
    return res;
  } catch {
    marcarFalla();
    return (await guardada()) || Response.error();
  }
}

// Botón "Actualizar" de la app: trae la página nueva directo del servidor, reemplaza la copia
// guardada y borra los datos guardados de la API para que se pidan de nuevo. Así el recargado
// no muestra la versión vieja aunque la red esté lenta (datos móviles).
self.addEventListener("message", (event) => {
  if (event.data !== "actualizar") return;
  const responder = (r) => event.ports[0]?.postMessage(r);
  event.waitUntil(
    (async () => {
      try {
        const res = await fetch("/index.html", { cache: "no-store" });
        const html = await res.text();
        if (!res.ok || ajena(res) || !html.includes('id="root"')) return responder("sin-servidor");
        const cache = await caches.open(VERSION);
        const pagina = () => new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        await cache.put("/index.html", pagina());
        await cache.put("/", pagina());
        for (const req of await cache.keys()) {
          if (new URL(req.url).pathname.startsWith("/api/")) await cache.delete(req);
        }
        ultimaFalla = 0;
        responder("listo");
      } catch {
        responder("sin-servidor");
      }
    })()
  );
});

// Stale-While-Revalidate: responde al instante con la copia guardada y, al mismo tiempo,
// la pide al servidor para dejar guardada la versión más nueva para la próxima vez.
function staleWhileRevalidate(event, request) {
  const red = fetch(request).then((res) => {
    if (res.ok && !ajena(res)) {
      const copia = res.clone();
      event.waitUntil(caches.open(VERSION).then((c) => c.put(request, copia)));
    }
    return res;
  });
  event.waitUntil(red.then(() => {}, () => {})); // que el service worker siga vivo hasta actualizar la copia
  // ignoreVary: las fotos llegan con "Vary: Accept" (WebP o PNG según el navegador); la copia
  // guardada sirve igual aunque la petición se haya hecho con otro Accept
  return caches.match(request, { ignoreVary: true }).then(async (guardada) => {
    if (guardada) return guardada; // "stale": lo guardado, sin esperar a la red
    try {
      return await red; // primera vez: no hay copia, se espera a la red
    } catch {
      // Sin conexión: una miniatura (?w=400) se reemplaza por la foto completa guardada
      return (await caches.match(request, { ignoreSearch: true, ignoreVary: true })) || Response.error();
    }
  });
}

// ---------- Cola de envíos sin conexión ----------
// La app guarda en IndexedDB (frontend/src/cola.js) lo que se envió sin internet; aquí se manda
// cuando vuelve la conexión. Background Sync (Chrome/Android) lo hace aunque la app esté cerrada.
const BD = "xplora-offline";
const ETIQUETA_SYNC = "xplora-cola";

function abrirBD() {
  return new Promise((resolver, rechazar) => {
    const pet = indexedDB.open(BD, 1);
    pet.onupgradeneeded = () => {
      const db = pet.result;
      if (!db.objectStoreNames.contains("cola")) db.createObjectStore("cola", { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains("lecturas")) db.createObjectStore("lecturas", { keyPath: "url" });
    };
    pet.onsuccess = () => resolver(pet.result);
    pet.onerror = () => rechazar(pet.error);
  });
}
async function colaTx(modo, accion) {
  const db = await abrirBD();
  return new Promise((resolver, rechazar) => {
    const t = db.transaction("cola", modo);
    const pet = accion(t.objectStore("cola"));
    t.oncomplete = () => resolver(pet?.result);
    t.onerror = () => rechazar(t.error);
  });
}

function cuerpoDe(item) {
  if (item.tipo === "formulario") {
    const fd = new FormData();
    for (const [k, v] of item.cuerpo) fd.append(k, v);
    return { body: fd, headers: { Accept: "application/json" } };
  }
  if (item.tipo === "json") return { body: JSON.stringify(item.cuerpo), headers: { "Content-Type": "application/json", Accept: "application/json" } };
  return { headers: { Accept: "application/json" } };
}

async function avisarClientes(mensaje) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(mensaje);
}

let procesando = null;
// Devuelve true si la cola quedó sin pendientes que dependan de la red
function procesarCola() {
  if (!procesando) procesando = mandarCola().finally(() => (procesando = null));
  return procesando;
}

async function mandarCola() {
  const items = (await colaTx("readonly", (s) => s.getAll())).filter((x) => x.estado !== "error");
  if (!items.length) return true;

  // ¿Quién tiene la sesión? Solo se manda lo de esa misma cuenta (nunca a nombre de otra)
  let yo;
  try {
    const r = await fetch("/api/v1/auth/yo", { credentials: "same-origin", headers: { Accept: "application/json" } });
    if (!r.ok || ajena(r) || !esJson(r)) return false;
    yo = await r.json();
  } catch {
    return false; // sin conexión todavía
  }

  const enviados = [];
  let sinRed = false;
  for (const item of items) {
    if (!yo) {
      if (item.estado !== "sesion") await colaTx("readwrite", (s) => s.put({ ...item, estado: "sesion", error: "Inicia sesión para enviarlo." }));
      continue;
    }
    if (item.idUsuario !== yo.id) continue; // es de otra cuenta: espera a que esa cuenta vuelva a entrar
    let res;
    try {
      res = await fetch(item.url, { method: item.metodo, credentials: "same-origin", ...cuerpoDe(item) });
    } catch {
      sinRed = true;
      break;
    }
    if (res.ok && !ajena(res)) {
      await colaTx("readwrite", (s) => s.delete(item.id));
      enviados.push({ descripcion: item.descripcion, olvidar: item.olvidar });
      continue;
    }
    if (ajena(res) || errorDelServidor(res) || res.status === 429) {
      sinRed = true; // servidor caído o saturado: se reintenta después
      break;
    }
    const cuerpo = await res.json().catch(() => null);
    const estado = res.status === 401 ? "sesion" : "error";
    await colaTx("readwrite", (s) => s.put({ ...item, estado, error: cuerpo?.error || "El servidor no aceptó este envío." }));
  }
  await avisarClientes({ tipo: "xplora-cola", enviados });
  return !sinRed;
}

self.addEventListener("sync", (event) => {
  if (event.tag !== ETIQUETA_SYNC) return;
  // Si falla por falta de red, el navegador lo vuelve a intentar más tarde
  event.waitUntil(procesarCola().then((ok) => { if (!ok) throw new Error("Sin conexión"); }));
});

self.addEventListener("message", (event) => {
  if (event.data === "procesar-cola") event.waitUntil(procesarCola());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // API: solo la de contenido público; lo demás (login, admin) pasa directo a la red
  if (url.pathname.startsWith("/api/")) {
    if (API_PUBLICA.test(url.pathname)) event.respondWith(conLimite(event, redPrimero(request, url.pathname), url.pathname));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(conLimite(event, navegar(request), "/index.html"));
    return;
  }

  if (STALE_WHILE_REVALIDATE.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, request));
    return;
  }

  // Cache First
  event.respondWith(
    caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(
      (guardado) =>
        guardado ||
        fetch(request).then((res) => {
          if (res.ok && !ajena(res)) {
            const copia = res.clone();
            caches.open(VERSION).then((c) => c.put(request, copia));
          }
          return res;
        })
    )
  );
});
