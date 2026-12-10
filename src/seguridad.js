/**
 * Protecciones generales del servidor.
 * - cabeceras():   le dicen al navegador qué puede cargar la app y qué no (evita inyección de código,
 *                  que otra página meta XplorA en un marco, que se adivine el tipo de archivo, etc.)
 * - mismoOrigen(): bloquea que otra página web mande formularios a la API usando la sesión del visitante (CSRF)
 * - limitarEscrituras(): tope de envíos por minuto por IP, para frenar abusos o robots
 */

// Qué puede cargar la página (Content-Security-Policy)
const POLITICA = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // React usa style="…" en algunos elementos
  "img-src 'self' data: blob:", // data: = ícono de iPhone; blob: = vista previa de la foto antes de subirla
  "font-src 'self' data:",
  "connect-src 'self' https://nominatim.openstreetmap.org", // buscador de ubicación del panel
  "frame-src https://www.openstreetmap.org", // mapa de cada lugar
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const esLocal = (host) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host || '');
const hostDe = (req) => req.get('x-forwarded-host') || req.get('host');

function cabeceras(req, res, next) {
  res.setHeader('Content-Security-Policy', POLITICA);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Cámara: solo XplorA (botón "Tomar foto" de los paneles); ninguna página incrustada puede usarla
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  // Con HTTPS (túnel u hosting): el navegador ya no intentará entrar por HTTP
  if (req.secure && !esLocal(hostDe(req))) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  next();
}

// En desarrollo, Vite (puerto 5173) reenvía la API a este servidor
const ORIGENES_DESARROLLO = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);
const LECTURA = new Set(['GET', 'HEAD', 'OPTIONS']);

// Direcciones que son la propia app. El túnel de VS Code (y muchos hostings) reenvían las peticiones
// a localhost, así que además del Host se aceptan la dirección pública (APP_URL) y la que reporta el proxy.
const hostDeUrl = (u) => {
  try {
    return new URL(u).host;
  } catch {
    return '';
  }
};
function hostsPropios(req) {
  const hosts = new Set([req.get('host'), hostDeUrl(process.env.APP_URL)]);
  for (const cab of ['x-forwarded-host', 'x-original-host']) {
    for (const h of String(req.get(cab) || '').split(',')) hosts.add(h.trim());
  }
  hosts.delete('');
  hosts.delete(undefined);
  return hosts;
}

function mismoOrigen(req, res, next) {
  if (LECTURA.has(req.method)) return next();
  const origen = req.get('origin');
  if (origen) {
    let host = '';
    try {
      host = new URL(origen).host;
    } catch {
      /* origen inválido */
    }
    const permitido = hostsPropios(req).has(host) || (process.env.NODE_ENV !== 'production' && ORIGENES_DESARROLLO.has(origen));
    if (!permitido) return res.status(403).json({ error: 'Solicitud no permitida.' });
  } else if (req.get('sec-fetch-site') === 'cross-site') {
    return res.status(403).json({ error: 'Solicitud no permitida.' });
  }
  next();
}

// Máximo de envíos (POST/PUT/DELETE) por IP por minuto. Las lecturas no se limitan.
const MAX_ESCRITURAS = 60;
const escrituras = new Map();
setInterval(() => {
  const ahora = Date.now();
  for (const [ip, r] of escrituras) if (r.hasta <= ahora) escrituras.delete(ip);
}, 60 * 1000).unref();

function limitarEscrituras(req, res, next) {
  if (LECTURA.has(req.method)) return next();
  const ahora = Date.now();
  let r = escrituras.get(req.ip);
  if (!r || r.hasta <= ahora) escrituras.set(req.ip, (r = { cuenta: 0, hasta: ahora + 60 * 1000 }));
  if (++r.cuenta > MAX_ESCRITURAS) {
    res.setHeader('Retry-After', String(Math.ceil((r.hasta - ahora) / 1000)));
    return res.status(429).json({ error: 'Vas muy rápido. Espera un minuto e inténtalo de nuevo.' });
  }
  next();
}

module.exports = { cabeceras, mismoOrigen, limitarEscrituras };
