/**
 * Se ejecuta solo antes de `npm start` (script "prestart").
 * 1. Compila el frontend (frontend/ -> public/). Si el código no cambió, el resultado es idéntico
 *    y la app NO muestra el aviso; si cambió, sale "Hay una nueva versión – Actualizar".
 * 2. Borra de public/assets las versiones viejas que ya no usa index.html.
 * Si la compilación falla, el servidor arranca igual con la última versión compilada.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const FRONTEND = path.join(RAIZ, 'frontend');
const ASSETS = path.join(RAIZ, 'public', 'assets');
const INDEX = path.join(RAIZ, 'public', 'index.html');

if (process.env.SIN_COMPILAR === '1') {
  console.log('[Compilar] SIN_COMPILAR=1: se usa la versión ya compilada.');
  process.exit(0);
}
if (!fs.existsSync(path.join(FRONTEND, 'node_modules'))) {
  console.warn('[Compilar] Falta instalar el frontend (cd frontend && npm install). Se usa la versión ya compilada.');
  process.exit(0);
}

const versionDe = () => (fs.existsSync(INDEX) ? fs.readFileSync(INDEX, 'utf8').match(/\/assets\/(index-[\w-]+\.js)/)?.[1] : null);
const antes = versionDe();

try {
  console.log('[Compilar] Compilando el frontend…');
  execSync('npm run build --silent', { cwd: FRONTEND, stdio: ['ignore', 'ignore', 'inherit'] });
} catch {
  console.warn('[Compilar] No se pudo compilar el frontend; se usa la última versión compilada.');
  process.exit(0);
}

// Limpieza: solo los bundles index-*.js / index-*.css que index.html ya no menciona
const html = fs.readFileSync(INDEX, 'utf8');
let borrados = 0;
for (const archivo of fs.readdirSync(ASSETS)) {
  if (/^index-[\w-]+\.(js|css)$/.test(archivo) && !html.includes(`/assets/${archivo}`)) {
    fs.unlinkSync(path.join(ASSETS, archivo));
    borrados++;
  }
}

const despues = versionDe();
console.log(
  antes === despues
    ? `[Compilar] Sin cambios en la app (${despues}).`
    : `[Compilar] Nueva versión de la app: ${despues}. Las apps abiertas mostrarán "Actualizar".` + (borrados ? ` (${borrados} archivos viejos borrados)` : '')
);
