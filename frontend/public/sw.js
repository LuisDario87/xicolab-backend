/* Service worker de XplorA
 * - Al instalarse descarga la app completa (HTML, JS, CSS e imágenes) para funcionar sin conexión.
 * - Páginas (navegación): red primero; sin conexión se usa la copia guardada.
 * - Archivos estáticos: caché primero; lo nuevo se guarda la primera vez que se pide.
 * Cambia VERSION cada vez que quieras forzar que los usuarios descarguen todo de nuevo.
 */
const VERSION = "xplora-v2";
const BASE = ["/", "/index.html", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

// Lee index.html y el bundle JS para descubrir todos los archivos que usa la app
async function descubrirArchivos() {
  const html = await (await fetch("/index.html", { cache: "no-store" })).text();
  const assets = [...html.matchAll(/\/assets\/[^"'\s)]+/g)].map((m) => m[0]);
  const imagenes = new Set();
  for (const js of assets.filter((a) => a.endsWith(".js"))) {
    const codigo = await (await fetch(js)).text();
    for (const m of codigo.matchAll(/\/(?:img|images)\/[\w\-/.]+\.(?:webp|png|jpe?g|svg)/g)) imagenes.add(m[0]);
    for (const m of codigo.matchAll(/\/assets\/[\w\-.]+\.(?:png|svg|webp|jpe?g)/g)) imagenes.add(m[0]);
  }
  return { assets, imagenes: [...imagenes] };
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await cache.addAll(BASE);
      const { assets, imagenes } = await descubrirArchivos();
      await cache.addAll(assets);
      // Imágenes: una por una para que una falla no cancele todo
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

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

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
