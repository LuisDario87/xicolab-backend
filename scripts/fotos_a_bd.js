/**
 * Copia a la tabla "fotos" las fotos subidas que están en disco
 * (public/img/subidas y uploads/propuestas). Se usa una vez al pasar al hosting.
 *
 * Uso (con las variables DB_* apuntando a la base del hosting):
 *   node scripts/fotos_a_bd.js
 * Se puede correr varias veces: las fotos que ya están en la base se saltan.
 */
require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');
const pool = require('../src/db');

const CARPETAS = [
  { dir: path.join(__dirname, '../public/img/subidas'), privada: 0 },
  { dir: path.join(__dirname, '../uploads/propuestas'), privada: 1 },
];
const NOMBRE_VALIDO = /^[a-z0-9-]+\.webp$/;

(async () => {
  let nuevas = 0;
  let saltadas = 0;
  for (const { dir, privada } of CARPETAS) {
    const archivos = await fs.readdir(dir).catch(() => []);
    for (const archivo of archivos.filter((a) => NOMBRE_VALIDO.test(a))) {
      const datos = await fs.readFile(path.join(dir, archivo));
      const [r] = await pool.query('INSERT IGNORE INTO fotos (archivo, privada, datos) VALUES (?, ?, ?)', [archivo, privada, datos]);
      if (r.affectedRows) nuevas++;
      else saltadas++;
    }
  }
  console.log(`Fotos copiadas a la base: ${nuevas} (ya estaban: ${saltadas})`);
  await pool.end();
})().catch(async (err) => {
  console.error('No se pudieron copiar las fotos:', err.message);
  await pool.end();
  process.exit(1);
});
