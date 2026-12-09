const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config();
const { leerSesion } = require('./auth');
const { cabeceras, mismoOrigen, limitarEscrituras } = require('./seguridad');
const fsp = require('fs/promises');
const sharp = require('sharp');
const { enviarFoto, leerFotoPublica, FOTOS_EN_BD } = require('./imagenes');

const app = express();
const PORT = process.env.PORT || 5000;

// Proxy de confianza, para que req.ip sea la IP real del visitante (límite de intentos)
// y req.secure sepa si se entró por HTTPS (cookie segura).
// - Túnel de VS Code (por defecto): reenvía desde localhost -> 'loopback'
// - Hosting (Railway, Render, etc.): TRUST_PROXY=1 (un proxy delante)
const confianza = process.env.TRUST_PROXY || 'loopback';
app.set('trust proxy', /^\d+$/.test(confianza) ? Number(confianza) : confianza);

// No anunciar qué programa usa el servidor
app.disable('x-powered-by');

// Middlewares globales. Sin CORS: la app y la API viven en la misma dirección.
app.use(cabeceras);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Miniaturas: /img/...?w=400 o ?w=800 devuelve la foto reducida a ese ancho (WebP).
// Las tarjetas se ven de ~200 px: así no descargan la foto completa de 1200 px.
// Se guardan en memoria para no volver a reducirlas en cada visita.
const PUBLICA = path.join(__dirname, '../public');
const ANCHOS = new Set([400, 800]);
const miniaturas = new Map();
const MAX_MINIATURAS = 300;
app.get(/^\/(img|images)\/[\w\-/]+\.(webp|png|jpe?g)$/, async (req, res, next) => {
  const ancho = Number(req.query.w);
  if (!ANCHOS.has(ancho) || req.path.includes('..')) return next();
  try {
    const clave = `${req.path}@${ancho}`;
    let datos = miniaturas.get(clave);
    if (!datos) {
      let original;
      if (req.path.startsWith('/img/subidas/')) original = await leerFotoPublica(path.basename(req.path));
      if (!original) {
        const webp = path.join(PUBLICA, req.path.replace(/\.(png|jpe?g)$/, '.webp'));
        const ruta = path.join(PUBLICA, req.path);
        original = await fsp.readFile(webp).catch(() => fsp.readFile(ruta)).catch(() => null);
      }
      if (!original) return next();
      datos = await sharp(original).resize({ width: ancho, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
      if (miniaturas.size >= MAX_MINIATURAS) miniaturas.delete(miniaturas.keys().next().value);
      miniaturas.set(clave, datos);
    }
    // Las fotos de /images (estados y destinos) conservan su nombre si se cambian: caché de 30 días
    const unica = !req.path.startsWith('/images/');
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': unica ? 'public, max-age=31536000, immutable' : 'public, max-age=2592000' });
    res.send(datos);
  } catch (err) {
    next(err);
  }
});

// Fotos subidas desde el panel guardadas en la base (hosting sin disco permanente: FOTOS_EN_BD=1).
// Si no está en la base, sigue a la carpeta public/ (fotos que ya venían con la app).
if (FOTOS_EN_BD) {
  app.get('/img/subidas/:archivo', async (req, res, next) => {
    try {
      // Cada foto subida tiene un nombre único: si cambia, cambia el nombre
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (!(await enviarFoto(res, req.params.archivo, { privada: false }))) {
        res.removeHeader('Cache-Control');
        next();
      }
    } catch (err) {
      next(err);
    }
  });
}

// Fotos subidas desde el panel: en un hosting con disco permanente viven ahí (DIR_SUBIDAS)
if (process.env.DIR_SUBIDAS) {
  app.use('/img/subidas', express.static(process.env.DIR_SUBIDAS, { maxAge: '365d', immutable: true }));
}

// Fotos de estados y destinos: si el navegador acepta WebP y existe la copia .webp
// (scripts/imagenes_webp.js), se entrega esa en lugar del PNG/JPG: pesa ~8 veces menos.
// La URL no cambia, así que la base de datos sigue igual.
app.get(/^\/images\/(estados|destinos)\/[\w-]+\.(png|jpe?g)$/, (req, res, next) => {
  res.setHeader('Vary', 'Accept');
  if (!(req.get('accept') || '').includes('image/webp')) return next();
  const webp = path.join(PUBLICA, req.path.replace(/\.(png|jpe?g)$/, '.webp'));
  require('fs').access(webp, (err) => {
    if (err) return next();
    res.sendFile(webp, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=2592000' } });
  });
});

// Caché del navegador:
// - Archivos con nombre único (el nombre cambia si cambia el contenido): 1 año
//   /assets (compilación de Vite), /img/*.webp y /img/subidas/* (fotos con código en el nombre)
// - Demás imágenes e íconos: 30 días
// - index.html, sw.js y manifest.json: siempre se revalidan para que la PWA reciba actualizaciones
const UN_ANIO = 'public, max-age=31536000, immutable';
app.use(express.static(PUBLICA, {
  maxAge: '1d',
  setHeaders: (res, ruta) => {
    const r = ruta.replace(/\\/g, '/');
    if (r.endsWith('index.html') || r.endsWith('sw.js') || r.endsWith('manifest.json')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (r.endsWith('robots.txt')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    } else if (r.includes('/public/assets/') || /\/public\/img\/(subidas\/)?[\w-]+\.webp$/.test(r)) {
      res.setHeader('Cache-Control', UN_ANIO);
    } else if (/\.(png|jpe?g|webp|svg|ico)$/.test(r)) {
      res.setHeader('Cache-Control', 'public, max-age=2592000');
    }
  }
}));

app.get('/api/v1/health', (req, res) => res.json({ status: 'online' }));

// API (MySQL). Sin caché HTTP: el service worker de la PWA decide qué guardar.
app.use('/api/v1', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache');
  next();
}, mismoOrigen, limitarEscrituras, leerSesion);
// Versión publicada de la PWA (nombre del bundle JS en public/index.html).
// La app la compara con la que tiene cargada para ofrecer "Actualizar" cuando hay una nueva.
app.get('/api/v1/version', (req, res) => {
  require('fs').readFile(path.join(__dirname, '../public/index.html'), 'utf8', (err, html) => {
    const m = !err && html.match(/\/assets\/(index-[\w-]+\.js)/);
    res.json({ version: m ? m[1] : null });
  });
});
// Datos del aviso de privacidad (están en .env para no publicarlos en el repositorio)
app.get('/api/v1/privacidad', (req, res) => {
  res.json({ responsable: process.env.PRIVACIDAD_RESPONSABLE || null, correo: process.env.PRIVACIDAD_CORREO || null });
});
app.use('/api/v1', require('./routes/contenido'));          // contenido público (lectura)
app.use('/api/v1/auth', require('./routes/auth'));          // registro, login, logout, yo
app.use('/api/v1', require('./routes/paneles'));            // administrador y prestador (con sesión)
app.use('/api/v1', require('./routes/opiniones'));          // calificaciones y comentarios
app.use('/api/v1', require('./routes/catalogo_admin'));     // administrador: estados y categorías

// Rutas de API inexistentes
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta de API no encontrada' }));

// Errores de la API
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  // Datos demasiado grandes o JSON mal formado (los mensajes originales vienen en inglés y con detalles internos)
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Datos inválidos.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Los datos enviados son demasiado grandes.' });
  // Errores esperados (datos inválidos, no encontrado): se muestran al usuario
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });

  console.error('[API]', err.code || '', err.message);
  if (['ER_TABLEACCESS_DENIED_ERROR', 'ER_COLUMNACCESS_DENIED_ERROR'].includes(err.code)) {
    console.error('[API] El usuario de MySQL de .env no tiene permiso para esta operación (revisa los GRANT).');
  }
  const sinBase = ['ECONNREFUSED', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'PROTOCOL_CONNECTION_LOST'].includes(err.code);
  res.status(sinBase ? 503 : 500).json({ error: sinBase ? 'Base de datos no disponible' : 'Error interno del servidor' });
});

// Fallback de la PWA (React Router): cualquier ruta que no sea de la API devuelve index.html
app.get(/^\/(?!api\/).*/, (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.listen(PORT, () => {
  console.log(`[XicoLab Backend] Servidor ejecutándose en el puerto ${PORT}`);
  console.log(`[PWA Config] Manifest servido en http://localhost:${PORT}/manifest.json`);
});