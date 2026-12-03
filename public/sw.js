/* Service worker de XplorA
 * - Al instalarse descarga la app (HTML, JS, CSS), los datos de la API y todas sus imágenes,
 *   para que funcione sin conexión desde la primera visita.
 * - Páginas y API de contenido: red primero (datos frescos); sin conexión, la copia guardada.
 * - Archivos estáticos (imágenes, JS, CSS): caché primero.
 * - Nunca guarda rutas privadas de la API (inicio de sesión, administración).
 * Cambia VERSION cuando quieras forzar que los usuarios descarguen todo de nuevo.
 */
const VERSION = "xplora-v7";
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

  // 2. Los datos: estados, destinos y la página de cada estado/destino con portal
  const api = ["/api/v1/estados", "/api/v1/destinos"];
  const conPortal = async (lista, ruta) => {
    try {
      const filas = await (await fetch(lista, { cache: "no-store" })).json();
      filas.filter((f) => f.tiene_portal).forEach((f) => api.push(`${ruta}/${f.slug}`));
    } catch {
      /* sin API: se guardará cuando el usuario navegue */
    }
  };
  await conPortal("/api/v1/estados", "/api/v1/estados");
  await conPortal("/api/v1/destinos", "/api/v1/destinos");
  for (const url of api) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        buscarImagenes(await res.clone().text());
        archivos.add({ url, res });
      }
    } catch {
      /* se ignora y se intenta al navegar */
    }
  }
  return { archivos: [...archivos], imagenes: [...imagenes] };
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await cache.addAll(BASE);
      const { archivos, imagenes } = await descubrirArchivos();
      for (const a of archivos) {
        if (typeof a === "string") await cache.add(a);
        else await cache.put(a.url, a.res);
      }
      // Imágenes una por una para que una falla no cancele todo
      await Promise.all(imagenes.map((url) => cache.add(url).catch(() => {})));
      await self.skipWaiting();
    })()
  );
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
  event.waitUntil(red.catch(() => {}));
  if (servidorConProblemas()) return copia;
  const espera = new Promise((resolver) =>
    setTimeout(() => {
      marcarFalla();
      resolver(copia);
    }, LIMITE_MS)
  );
  return Promise.race([red, espera]);
}

// Red primero; si no hay red o el servidor falla, lo guardado
function redPrimero(request, claveCache) {
  const clave = claveCache || request;
  return fetch(request)
    .then(async (res) => {
      const nuestra = !ajena(res) && esJson(res);
      if (res.ok && nuestra) {
        ultimaFalla = 0; // el servidor volvió
        const copia = res.clone();
        caches.open(VERSION).then((c) => c.put(clave, copia));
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

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(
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
