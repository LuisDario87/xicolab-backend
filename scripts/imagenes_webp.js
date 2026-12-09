/**
 * Crea una copia WebP (más ligera) de cada PNG/JPG de public/images/estados y public/images/destinos.
 * El servidor entrega la WebP en lugar del PNG a los navegadores que la soportan (src/app.js),
 * así la base de datos sigue apuntando a los mismos nombres .png.
 *
 * Uso: node scripts/imagenes_webp.js   (vuelve a correrlo si agregas o cambias fotos en esas carpetas)
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const CARPETAS = ['estados', 'destinos'].map((c) => path.join(__dirname, '../public/images', c));
const ANCHO_MAX = 1600; // también se usan como portada a todo lo ancho

(async () => {
  let antes = 0;
  let despues = 0;
  for (const carpeta of CARPETAS) {
    for (const nombre of fs.readdirSync(carpeta)) {
      if (!/\.(png|jpe?g)$/i.test(nombre)) continue;
      const origen = path.join(carpeta, nombre);
      const destino = origen.replace(/\.(png|jpe?g)$/i, '.webp');
      await sharp(origen).rotate().resize({ width: ANCHO_MAX, withoutEnlargement: true }).webp({ quality: 78 }).toFile(destino);
      antes += fs.statSync(origen).size;
      despues += fs.statSync(destino).size;
    }
  }
  const mb = (b) => (b / 1024 / 1024).toFixed(1);
  console.log(`Listo: ${mb(antes)} MB en PNG/JPG -> ${mb(despues)} MB en WebP`);
})();
