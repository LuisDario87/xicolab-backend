/**
 * Fotos que suben los administradores.
 * - Se reciben en memoria (máx. 8 MB) y se comprueba que de verdad sean imágenes.
 * - Se optimizan igual que las del Figma: WebP, máximo 1200 px de ancho.
 * - Se guardan en public/img/subidas/ y en la base solo se guarda su ruta.
 * - En un hosting sin disco permanente (Render gratis) se usa FOTOS_EN_BD=1: el archivo
 *   se guarda en la tabla "fotos" y se sirve desde ahí con la misma dirección /img/subidas/...
 */
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const { ErrorDatos } = require('./validar');
const pool = require('./db');

const EN_BD = process.env.FOTOS_EN_BD === '1';

// En un hosting se apuntan a un disco permanente (volumen) con DIR_SUBIDAS y DIR_PRIVADAS
const CARPETA = process.env.DIR_SUBIDAS || path.join(__dirname, '../public/img/subidas');
const URL_BASE = '/img/subidas';
// Hasta 100 megapíxeles (más que cualquier foto de celular común)
const MAX_PIXELES = 100 * 1000 * 1000;
const FORMATOS = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff']);

// Solo una imagen por petición, máximo 8 MB, y solo los campos de texto que esperamos
const subida = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 30, fieldSize: 20 * 1024 },
}).single('imagen');

// Dos fotos opcionales (estado: "imagen" = tarjeta, "portada" = foto grande de su página)
const subidaDoble = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 2, fields: 30, fieldSize: 20 * 1024 },
}).fields([{ name: 'imagen', maxCount: 1 }, { name: 'portada', maxCount: 1 }]);

// Envuelve multer para devolver mensajes claros
const conMensajes = (mw) => (req, res, next) => {
  mw(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new ErrorDatos('La imagen pesa más de 8 MB. Usa una más ligera.'));
    if (err instanceof multer.MulterError) return next(new ErrorDatos('No se pudo leer la imagen enviada.'));
    next(err);
  });
};
const recibirDosImagenes = conMensajes(subidaDoble);

// Borra del disco una foto pública, solo si se subió desde el panel (las del diseño se conservan)
async function borrarSubidaPorUrl(url) {
  if (typeof url === 'string' && /^\/img\/subidas\/[a-z0-9-]+\.webp$/.test(url)) {
    await borrarImagen({ archivo: path.basename(url), privada: false, ruta: path.join(CARPETA, path.basename(url)) });
  }
}

function recibirImagen(req, res, next) {
  subida(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new ErrorDatos('La imagen pesa más de 8 MB. Usa una más ligera.'));
    if (err instanceof multer.MulterError) return next(new ErrorDatos('No se pudo leer la imagen enviada.'));
    next(err);
  });
}

const slug = (s) =>
  String(s || 'foto')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50) || 'foto';

// Fotos de propuestas pendientes: carpeta PRIVADA (fuera de public/, no se puede abrir por internet)
const PRIVADA = process.env.DIR_PRIVADAS || path.join(__dirname, '../uploads/propuestas');
const NOMBRE_VALIDO = /^[a-z0-9-]+\.webp$/;

const rutaPrivada = (archivo) => {
  if (!NOMBRE_VALIDO.test(archivo || '')) throw new Error('Nombre de archivo inválido');
  return path.join(PRIVADA, archivo);
};

// Convierte la imagen subida a WebP optimizado. Lanza ErrorDatos si no es una imagen válida.
// Con { privada: true } se guardará en la carpeta privada (propuestas pendientes).
async function prepararImagen(archivo, nombre, { privada = false } = {}) {
  let meta;
  try {
    meta = await sharp(archivo.buffer, { limitInputPixels: false }).metadata(); // solo lee el encabezado; el tamaño se revisa abajo
  } catch {
    throw new ErrorDatos('El archivo no es una imagen válida.');
  }
  if (!FORMATOS.has(meta.format)) throw new ErrorDatos('Formato no permitido. Usa JPG, PNG, WebP o GIF.');
  if ((meta.width || 0) * (meta.height || 0) > MAX_PIXELES) throw new ErrorDatos('La imagen es demasiado grande (más de 100 megapíxeles). Usa una más pequeña.');
  if ((meta.width || 0) < 200 || (meta.height || 0) < 150) throw new ErrorDatos('La imagen es muy pequeña (mínimo 200 × 150 píxeles).');

  const buffer = await sharp(archivo.buffer, { animated: false, limitInputPixels: MAX_PIXELES })
    .rotate() // respeta la orientación de las fotos de celular
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer();
  const archivoFinal = `${slug(nombre)}-${crypto.randomBytes(4).toString('hex')}.webp`;
  return privada
    ? { buffer, archivo: archivoFinal, privada: true, ruta: rutaPrivada(archivoFinal) }
    : { buffer, archivo: archivoFinal, privada: false, url: `${URL_BASE}/${archivoFinal}`, ruta: path.join(CARPETA, archivoFinal) };
}

async function guardarImagen(img) {
  if (EN_BD) {
    await pool.query('INSERT INTO fotos (archivo, privada, datos) VALUES (?, ?, ?)', [img.archivo, img.privada ? 1 : 0, img.buffer]);
    return;
  }
  await fs.mkdir(path.dirname(img.ruta), { recursive: true });
  await fs.writeFile(img.ruta, img.buffer);
}

async function borrarImagen(img) {
  if (!img) return;
  if (EN_BD) {
    await pool.query('DELETE FROM fotos WHERE archivo = ? AND privada = ?', [img.archivo, img.privada ? 1 : 0]).catch(() => {});
    return;
  }
  await fs.unlink(img.ruta).catch(() => {});
}

// Al aprobar una propuesta: copia su foto privada a la parte pública. Devuelve { url, ... }.
async function publicarImagenPrivada(archivo) {
  rutaPrivada(archivo); // valida el nombre
  if (EN_BD) {
    const [r] = await pool.query('INSERT INTO fotos (archivo, privada, datos) SELECT archivo, 0, datos FROM fotos WHERE archivo = ? AND privada = 1', [archivo]);
    if (!r.affectedRows) throw new Error('Foto privada no encontrada');
    return { archivo, privada: false, url: `${URL_BASE}/${archivo}` };
  }
  const destino = path.join(CARPETA, archivo);
  await fs.mkdir(CARPETA, { recursive: true });
  await fs.copyFile(rutaPrivada(archivo), destino);
  return { archivo, privada: false, url: `${URL_BASE}/${archivo}`, ruta: destino };
}

async function borrarImagenPrivada(archivo) {
  if (!archivo) return;
  if (EN_BD) return borrarImagen({ archivo, privada: true });
  await fs.unlink(rutaPrivada(archivo)).catch(() => {});
}

// Bytes de una foto pública subida desde el panel (para hacer miniaturas). null si no existe.
async function leerFotoPublica(archivo) {
  if (!NOMBRE_VALIDO.test(archivo || '')) return null;
  if (EN_BD) {
    const [[f]] = await pool.query('SELECT datos FROM fotos WHERE archivo = ? AND privada = 0', [archivo]);
    return f ? f.datos : null;
  }
  return fs.readFile(path.join(CARPETA, archivo)).catch(() => null);
}

// Manda una foto (pública o privada) al navegador. Devuelve false si no existe.
async function enviarFoto(res, archivo, { privada }) {
  if (!NOMBRE_VALIDO.test(archivo || '')) return false;
  if (EN_BD) {
    const [[f]] = await pool.query('SELECT datos FROM fotos WHERE archivo = ? AND privada = ?', [archivo, privada ? 1 : 0]);
    if (!f) return false;
    res.type('image/webp').send(f.datos);
    return true;
  }
  const ruta = privada ? rutaPrivada(archivo) : path.join(CARPETA, archivo);
  try {
    await fs.access(ruta);
  } catch {
    return false;
  }
  res.sendFile(ruta);
  return true;
}

module.exports = {
  recibirImagen,
  recibirDosImagenes,
  borrarSubidaPorUrl,
  prepararImagen,
  guardarImagen,
  borrarImagen,
  rutaPrivada,
  publicarImagenPrivada,
  borrarImagenPrivada,
  enviarFoto,
  leerFotoPublica,
  FOTOS_EN_BD: EN_BD,
};
