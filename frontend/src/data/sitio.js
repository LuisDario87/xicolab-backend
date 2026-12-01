// Datos fijos de la interfaz. El contenido turístico (estados, destinos, atractivos)
// viene de la API (MySQL) — ver src/api.js.

export const heroes = {
  home: "/img/91faa4d60264.webp",
  estados: "/img/4193214168b3.webp",
  acerca: "/img/eadff7535f84.webp",
  puebla: "/img/4603dbdd1939.webp",
};

export const API = {
  estados: "/api/v1/estados",
  destinos: "/api/v1/destinos",
  destino: (slug) => `/api/v1/destinos/${slug}`,
};

export const TELEFONO_GENERAL = "764 764 0212";

export const sinAcentos = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const mapsUrl = (lugar, destino = "Xicotepec de Juárez") =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lugar}, ${destino}, Puebla`)}`;

// Ruta de la página de un estado o destino (null si todavía no tiene portal)
export const rutaEstado = (e) => (e.tiene_portal ? `/estados/${e.slug}` : null);
export const rutaDestino = (d) => (d.tiene_portal ? `/destinos/${d.slug}` : null);
