const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares globales
app.use(cors());
app.use(express.json());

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

// API de contenido (lectura desde MySQL). Sin caché HTTP: el service worker de la PWA decide.
app.use('/api/v1', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache');
  next();
}, require('./routes/contenido'));

// Rutas de API inexistentes
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta de API no encontrada' }));

// Errores de la API (por ejemplo, MySQL apagado)
app.use((err, req, res, next) => {
  console.error('[API]', err.code || '', err.message);
  if (res.headersSent) return next(err);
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