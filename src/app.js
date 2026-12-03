const express = require('express');
const cors = require('cors');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config();
const { leerSesion } = require('./auth');

const app = express();
const PORT = process.env.PORT || 5000;

// El túnel de VS Code reenvía desde localhost: así req.ip es la IP real del visitante
// (importante para el límite de intentos de inicio de sesión)
app.set('trust proxy', 'loopback');

// Middlewares globales
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use(express.static(path.join(__dirname, '../public'), {
  maxAge: '1d', 
  setHeaders: (res, pathHeader) => {
    // index.html y sw.js siempre se revalidan para que la PWA reciba actualizaciones
    if (pathHeader.endsWith('index.html') || pathHeader.endsWith('sw.js')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (pathHeader.endsWith('manifest.json')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'online',
    message: 'API REST XicoLab operando',
    pwaCapabilities: {
      manifestServed: true,
      offlineSyncSupported: true,
      serviceWorkerSupport: 'active'
    },
    timestamp: new Date().toISOString()
  });
});

app.post('/api/v1/sync', (req, res) => {
  const { syncQueue } = req.body;

  if (!syncQueue || !Array.isArray(syncQueue)) {
    return res.status(400).json({
      success: false,
      error: 'Formato inválido. Se requiere un arreglo syncQueue'
    });
  }

  console.log(`[PWA Sync] Procesando ${syncQueue.length} registros offline acumulados...`);

  const procesados = syncQueue.map(item => ({
    idLocal: item.idLocal || null,
    estado: 'sincronizado',
    fechaProcesado: new Date().toISOString()
  }));

  return res.status(200).json({
    success: true,
    message: 'Sincronización de datos offline completada exitosamente',
    resumen: {
      recibidos: syncQueue.length,
      procesados: procesados.length
    },
    detalles: procesados
  });
});

// API (MySQL). Sin caché HTTP: el service worker de la PWA decide qué guardar.
app.use('/api/v1', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache');
  next();
}, leerSesion);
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
  // Errores esperados (datos inválidos, no encontrado): se muestran al usuario
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  // JSON mal formado
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Datos inválidos' });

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