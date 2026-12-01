/* Service worker de XplorA
 * - Al instalarse descarga la app (HTML, JS, CSS), los datos de la API y todas sus imágenes,
 *   para que funcione sin conexión desde la primera visita.
 * - Páginas y API de contenido: red primero (datos frescos); sin conexión, la copia guardada.
 * - Archivos estáticos (imágenes, JS, CSS): caché primero.
 * - Nunca guarda rutas privadas de la API (inicio de sesión, administración).
 * Cambia VERSION cuando quieras forzar que los usuarios descarguen todo de nuevo.
 */
const VERSION = "xplora-v4";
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

// Red primero; si falla, lo guardado
function redPrimero(request, claveCache) {
  return fetch(request)
    .then((res) => {
      if (res.ok) {
        const copia = res.clone();
        caches.open(VERSION).then((c) => c.put(claveCache || request, copia));
      }
      return res;
    })
    .catch(async () => (await caches.match(claveCache || request)) || Response.error());
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // API: solo la de contenido público; lo demás (login, admin) pasa directo a la red
  if (url.pathname.startsWith("/api/")) {
    if (API_PUBLICA.test(url.pathname)) event.respondWith(redPrimero(request, url.pathname));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) {
            const copia = res.clone();
            caches.open(VERSION).then((c) => c.put("/index.html", copia));
          }
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(
      (guardado) =>
        guardado ||
        fetch(request).then((res) => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(VERSION).then((c) => c.put(request, copia));
          }
          return res;
        })
    )
  );
});
