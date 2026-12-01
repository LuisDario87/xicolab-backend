// Datos fijos de la interfaz. El contenido turístico (estados, destinos, atractivos)
// viene de la API (MySQL) — ver src/api.js.

export const heroes = {
  home: "/img/91faa4d60264.webp",
  estados: "/img/4193214168b3.webp",
  acerca: "/img/eadff7535f84.webp",
};

export const API = {
  estados: "/api/v1/estados",
  estado: (slug) => `/api/v1/estados/${slug}`,
  destinos: "/api/v1/destinos",
  destino: (slug) => `/api/v1/destinos/${slug}`,
};

// Solo las categorías y pestañas que ya tienen lugares cargados
export const categoriasConContenido = (categorias) =>
  categorias
    .map((c) => ({ ...c, subcategorias: c.subcategorias.filter((s) => s.atractivos.length > 0) }))
    .filter((c) => c.subcategorias.length > 0);

export const TELEFONO_GENERAL = "764 764 0212";

export const sinAcentos = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const mapsUrl = (lugar, destino = "Xicotepec de Juárez") =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lugar}, ${destino}, Puebla`)}`;

// Ruta de la página de un estado o destino (null si todavía no tiene portal)
export const rutaEstado = (e) => (e.tiene_portal ? `/estados/${e.slug}` : null);
export const rutaDestino = (d) => (d.tiene_portal ? `/destinos/${d.slug}` : null);
