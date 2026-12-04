/**
 * Fotos que suben los administradores.
 * - Se reciben en memoria (máx. 8 MB) y se comprueba que de verdad sean imágenes.
 * - Se optimizan igual que las del Figma: WebP, máximo 1200 px de ancho.
 * - Se guardan en public/img/subidas/ y en la base solo se guarda su ruta.
 */
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const { ErrorDatos } = require('./validar');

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
    await fs.unlink(path.join(CARPETA, path.basename(url))).catch(() => {});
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
    ? { buffer, archivo: archivoFinal, ruta: rutaPrivada(archivoFinal) }
    : { buffer, archivo: archivoFinal, url: `${URL_BASE}/${archivoFinal}`, ruta: path.join(CARPETA, archivoFinal) };
}

async function guardarImagen(img) {
  await fs.mkdir(path.dirname(img.ruta), { recursive: true });
  await fs.writeFile(img.ruta, img.buffer);
}

async function borrarImagen(img) {
  if (img) await fs.unlink(img.ruta).catch(() => {});
}

// Al aprobar una propuesta: copia su foto privada a la carpeta pública. Devuelve { url, ruta }.
async function publicarImagenPrivada(archivo) {
  const destino = path.join(CARPETA, archivo);
  await fs.mkdir(CARPETA, { recursive: true });
  await fs.copyFile(rutaPrivada(archivo), destino);
  return { url: `${URL_BASE}/${archivo}`, ruta: destino };
}

async function borrarImagenPrivada(archivo) {
  if (archivo) await fs.unlink(rutaPrivada(archivo)).catch(() => {});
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
};
