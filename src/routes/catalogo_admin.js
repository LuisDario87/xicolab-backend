/**
 * Panel de administrador: estados y categorías (crear, editar y eliminar).
 *   GET    /api/v1/administrador/estados            -> todos los estados con sus datos y cuántos destinos tienen
 *   POST   /api/v1/administrador/estados            -> nuevo estado (multipart: datos + "imagen" obligatoria + "portada" opcional)
 *   PUT    /api/v1/administrador/estados/:id        -> editar (multipart: datos; fotos opcionales; quitar_portada)
 *   DELETE /api/v1/administrador/estados/:id        -> eliminar (solo si no tiene destinos)
 *   GET    /api/v1/administrador/destinos?id_estado  -> pueblos de un estado, con cuántos lugares/propuestas tienen
 *   POST   /api/v1/administrador/destinos           -> nuevo pueblo (multipart: id_estado, datos, "imagen" obligatoria, "portada")
 *   PUT    /api/v1/administrador/destinos/:id       -> editar pueblo
 *   DELETE /api/v1/administrador/destinos/:id       -> eliminar (solo si no tiene lugares ni propuestas)
 *   GET    /api/v1/administrador/categorias         -> categorías con sus secciones y cuántos lugares/propuestas usan cada una
 *   POST   /api/v1/administrador/categorias         -> { nombre, plantilla, secciones: ["…"] }
 *   PUT    /api/v1/administrador/categorias/:id     -> { nombre, plantilla, secciones: [{ id_subcategoria?, nombre }] }
 *   DELETE /api/v1/administrador/categorias/:id     -> eliminar (solo si ninguna sección tiene lugares ni propuestas)
 * Las categorías son comunes a todos los estados y destinos: una categoría nueva está disponible para todos.
 * El "slug" (la parte de la dirección web) no cambia al renombrar, para no romper enlaces ni apps instaladas.
 */
const express = require('express');
const pool = require('../db');
const { requiere } = require('../auth');
const v = require('../validar');
const { recibirDosImagenes, prepararImagen, guardarImagen, borrarImagen, borrarSubidaPorUrl } = require('../imagenes');

const router = express.Router();
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const soloAdmin = requiere('administrador');

async function enTransaccion(fn) {
  const con = await pool.getConnection();
  try {
    await con.beginTransaction();
    const r = await fn(con);
    await con.commit();
    return r;
  } catch (err) {
    await con.rollback();
    throw err;
  } finally {
    con.release();
  }
}

const hacerSlug = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

const coordenada = (valor, min, max, nombre) => {
  if (valor === undefined || valor === null || String(valor).trim() === '') return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < min || n > max) throw new v.ErrorDatos(`La ${nombre} debe ser un número entre ${min} y ${max}.`);
  return n;
};

const si = (x) => x === true || x === 'true' || x === '1' || x === 'on';
const noEncontrado = (que) => Object.assign(new Error(`Ese ${que} ya no existe.`), { status: 404 });

// ======================================================================= ESTADOS

function datosEstado(b) {
  const nombre = v.texto(b.nombre, { min: 2, max: 60 });
  if (!nombre) throw new v.ErrorDatos('Escribe el nombre del estado (de 2 a 60 caracteres).');
  return {
    nombre,
    resumen: v.opcional(b.resumen, 400),
    descripcion: v.opcional(b.descripcion, 5000),
    latitud: coordenada(b.latitud, -90, 90, 'latitud'),
    longitud: coordenada(b.longitud, -180, 180, 'longitud'),
    tiene_portal: si(b.tiene_portal),
  };
}

// Prepara (sin guardar aún) las fotos que vengan en la petición
async function fotosDe(req, nombre) {
  const tarjeta = req.files?.imagen?.[0];
  const portada = req.files?.portada?.[0];
  const alt = v.texto(req.body.nombre_imagen, { max: 255 }) || nombre;
  return {
    tarjeta: tarjeta ? await prepararImagen(tarjeta, alt) : null,
    portada: portada ? await prepararImagen(portada, `${alt}-portada`) : null,
  };
}

router.get(
  '/administrador/estados',
  soloAdmin,
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      `SELECT e.id_estado, e.nombre, e.slug, e.imagen, e.imagen_portada, e.resumen, e.descripcion, e.latitud, e.longitud, e.tiene_portal,
              (SELECT COUNT(*) FROM destinos d WHERE d.id_estado = e.id_estado) AS destinos
         FROM estados e ORDER BY e.nombre`
    );
    res.json(filas.map((e) => ({ ...e, tiene_portal: e.tiene_portal === 1 })));
  })
);

router.post(
  '/administrador/estados',
  soloAdmin,
  recibirDosImagenes,
  conErrores(async (req, res) => {
    const d = datosEstado(req.body);
    const slug = hacerSlug(d.nombre);
    if (!slug) throw new v.ErrorDatos('El nombre del estado no es válido.');
    if (!req.files?.imagen?.[0]) throw new v.ErrorDatos('Elige una foto para la tarjeta del estado.');
    const [[existe]] = await pool.query('SELECT 1 FROM estados WHERE nombre = ? OR slug = ?', [d.nombre, slug]);
    if (existe) throw new v.ErrorDatos('Ya existe un estado con ese nombre.');

    const f = await fotosDe(req, d.nombre);
    const guardadas = [f.tarjeta, f.portada].filter(Boolean);
    for (const img of guardadas) await guardarImagen(img);
    try {
      await pool.query(
        `INSERT INTO estados (nombre, slug, imagen, resumen, descripcion, imagen_portada, latitud, longitud, tiene_portal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [d.nombre, slug, f.tarjeta.url, d.resumen, d.descripcion, (f.portada || f.tarjeta).url, d.latitud, d.longitud, d.tiene_portal]
      );
    } catch (err) {
      for (const img of guardadas) await borrarImagen(img);
      if (err.code === 'ER_DUP_ENTRY') throw new v.ErrorDatos('Ya existe un estado con ese nombre.');
      throw err;
    }
    console.log(`[Panel] ${req.usuario.nombre} agregó el estado "${d.nombre}"`);
    res.status(201).json({ slug });
  })
);

router.put(
  '/administrador/estados/:id',
  soloAdmin,
  recibirDosImagenes,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const d = datosEstado(req.body);
    const [[actual]] = await pool.query('SELECT * FROM estados WHERE id_estado = ?', [id]);
    if (!actual) throw noEncontrado('estado');
    const [[repetido]] = await pool.query('SELECT 1 FROM estados WHERE nombre = ? AND id_estado <> ?', [d.nombre, id]);
    if (repetido) throw new v.ErrorDatos('Ya existe otro estado con ese nombre.');

    const f = await fotosDe(req, d.nombre);
    const imagen = f.tarjeta ? f.tarjeta.url : actual.imagen;
    // Portada: nueva foto > quitarla (usa la de la tarjeta) > la que ya tenía
    const portada = f.portada ? f.portada.url : si(req.body.quitar_portada) ? imagen : actual.imagen_portada || imagen;
    const nuevas = [f.tarjeta, f.portada].filter(Boolean);
    for (const img of nuevas) await guardarImagen(img);
    try {
      await pool.query(
        `UPDATE estados SET nombre = ?, imagen = ?, resumen = ?, descripcion = ?, imagen_portada = ?, latitud = ?, longitud = ?, tiene_portal = ?
          WHERE id_estado = ?`,
        [d.nombre, imagen, d.resumen, d.descripcion, portada, d.latitud, d.longitud, d.tiene_portal, id]
      );
    } catch (err) {
      for (const img of nuevas) await borrarImagen(img);
      throw err;
    }
    // Fotos que ya no se usan (solo las subidas desde el panel)
    for (const vieja of new Set([actual.imagen, actual.imagen_portada])) {
      if (vieja && vieja !== imagen && vieja !== portada) await borrarSubidaPorUrl(vieja);
    }
    console.log(`[Panel] ${req.usuario.nombre} editó el estado "${d.nombre}"`);
    res.json({ ok: true });
  })
);

router.delete(
  '/administrador/estados/:id',
  soloAdmin,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const [[e]] = await pool.query(
      'SELECT nombre, imagen, imagen_portada, (SELECT COUNT(*) FROM destinos d WHERE d.id_estado = e.id_estado) AS destinos FROM estados e WHERE id_estado = ?',
      [id]
    );
    if (!e) throw noEncontrado('estado');
    if (e.destinos > 0) {
      throw new v.ErrorDatos(`No se puede eliminar "${e.nombre}": tiene ${e.destinos} destino(s) con sus lugares. Esos destinos se tendrían que quitar primero.`);
    }
    await pool.query('DELETE FROM estados WHERE id_estado = ?', [id]);
    for (const url of new Set([e.imagen, e.imagen_portada])) await borrarSubidaPorUrl(url);
    console.log(`[Panel] ${req.usuario.nombre} eliminó el estado "${e.nombre}"`);
    res.json({ ok: true, nombre: e.nombre });
  })
);

// ======================================================================= PUEBLOS (destinos)

function datosDestino(b) {
  const nombre = v.texto(b.nombre, { min: 2, max: 100 });
  if (!nombre) throw new v.ErrorDatos('Escribe el nombre del pueblo (de 2 a 100 caracteres).');
  return {
    nombre,
    nombre_corto: v.opcional(b.nombre_corto, 60),
    resumen: v.opcional(b.resumen, 400),
    descripcion: v.opcional(b.descripcion, 5000),
    latitud: coordenada(b.latitud, -90, 90, 'latitud'),
    longitud: coordenada(b.longitud, -180, 180, 'longitud'),
    tiene_portal: si(b.tiene_portal),
    destacado: si(b.destacado),
  };
}

// Slug único entre todos los destinos (si se repite, se le agrega el estado)
async function slugDestinoLibre(nombre, slugEstado) {
  const base = hacerSlug(nombre);
  if (!base) throw new v.ErrorDatos('El nombre del pueblo no es válido.');
  for (const candidato of [base, `${base}-${slugEstado}`, ...[2, 3, 4, 5].map((n) => `${base}-${slugEstado}-${n}`)]) {
    const [[usado]] = await pool.query('SELECT 1 FROM destinos WHERE slug = ?', [candidato]);
    if (!usado) return candidato;
  }
  throw new v.ErrorDatos('Ya hay demasiados pueblos con ese nombre.');
}

router.get(
  '/administrador/destinos',
  soloAdmin,
  conErrores(async (req, res) => {
    const idEstado = v.entero(req.query.id_estado);
    if (!idEstado) throw new v.ErrorDatos('Elige un estado.');
    const [filas] = await pool.query(
      `SELECT d.id_destino, d.id_estado, d.nombre, d.nombre_corto, d.slug, d.resumen, d.descripcion, d.imagen, d.imagen_portada,
              d.latitud, d.longitud, d.tiene_portal, d.destacado,
              (SELECT COUNT(*) FROM atractivos a WHERE a.id_destino = d.id_destino) AS lugares,
              (SELECT COUNT(*) FROM propuestas p WHERE p.id_destino = d.id_destino) AS propuestas
         FROM destinos d WHERE d.id_estado = ? ORDER BY d.nombre`,
      [idEstado]
    );
    res.json(filas.map((d) => ({ ...d, tiene_portal: d.tiene_portal === 1, destacado: d.destacado === 1 })));
  })
);

router.post(
  '/administrador/destinos',
  soloAdmin,
  recibirDosImagenes,
  conErrores(async (req, res) => {
    const idEstado = v.entero(req.body.id_estado);
    const [[estado]] = await pool.query('SELECT id_estado, slug FROM estados WHERE id_estado = ?', [idEstado || 0]);
    if (!estado) throw new v.ErrorDatos('Elige el estado al que pertenece el pueblo.');
    const d = datosDestino(req.body);
    if (!req.files?.imagen?.[0]) throw new v.ErrorDatos('Elige una foto para la tarjeta del pueblo.');
    const [[repetido]] = await pool.query('SELECT 1 FROM destinos WHERE id_estado = ? AND nombre = ?', [idEstado, d.nombre]);
    if (repetido) throw new v.ErrorDatos('Ese estado ya tiene un pueblo con ese nombre.');
    const slug = await slugDestinoLibre(d.nombre, estado.slug);

    const f = await fotosDe(req, d.nombre);
    const guardadas = [f.tarjeta, f.portada].filter(Boolean);
    for (const img of guardadas) await guardarImagen(img);
    try {
      await pool.query(
        `INSERT INTO destinos (id_estado, nombre, nombre_corto, slug, resumen, descripcion, imagen, imagen_portada, latitud, longitud, tiene_portal, destacado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [idEstado, d.nombre, d.nombre_corto, slug, d.resumen, d.descripcion, f.tarjeta.url, (f.portada || f.tarjeta).url,
          d.latitud, d.longitud, d.tiene_portal, d.destacado]
      );
    } catch (err) {
      for (const img of guardadas) await borrarImagen(img);
      throw err;
    }
    console.log(`[Panel] ${req.usuario.nombre} agregó el pueblo "${d.nombre}"`);
    res.status(201).json({ slug });
  })
);

router.put(
  '/administrador/destinos/:id',
  soloAdmin,
  recibirDosImagenes,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const d = datosDestino(req.body);
    const [[actual]] = await pool.query('SELECT * FROM destinos WHERE id_destino = ?', [id]);
    if (!actual) throw noEncontrado('pueblo');
    const [[repetido]] = await pool.query('SELECT 1 FROM destinos WHERE id_estado = ? AND nombre = ? AND id_destino <> ?', [actual.id_estado, d.nombre, id]);
    if (repetido) throw new v.ErrorDatos('Ese estado ya tiene otro pueblo con ese nombre.');

    const f = await fotosDe(req, d.nombre);
    const imagen = f.tarjeta ? f.tarjeta.url : actual.imagen;
    const portada = f.portada ? f.portada.url : si(req.body.quitar_portada) ? imagen : actual.imagen_portada || imagen;
    const nuevas = [f.tarjeta, f.portada].filter(Boolean);
    for (const img of nuevas) await guardarImagen(img);
    try {
      await pool.query(
        `UPDATE destinos SET nombre = ?, nombre_corto = ?, resumen = ?, descripcion = ?, imagen = ?, imagen_portada = ?,
                latitud = ?, longitud = ?, tiene_portal = ?, destacado = ? WHERE id_destino = ?`,
        [d.nombre, d.nombre_corto, d.resumen, d.descripcion, imagen, portada, d.latitud, d.longitud, d.tiene_portal, d.destacado, id]
      );
    } catch (err) {
      for (const img of nuevas) await borrarImagen(img);
      throw err;
    }
    for (const vieja of new Set([actual.imagen, actual.imagen_portada])) {
      if (vieja && vieja !== imagen && vieja !== portada) await borrarSubidaPorUrl(vieja);
    }
    console.log(`[Panel] ${req.usuario.nombre} editó el pueblo "${d.nombre}"`);
    res.json({ ok: true });
  })
);

router.delete(
  '/administrador/destinos/:id',
  soloAdmin,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const d = await enTransaccion(async (con) => {
      const [[d]] = await con.query(
        `SELECT nombre, imagen, imagen_portada,
                (SELECT COUNT(*) FROM atractivos a WHERE a.id_destino = d.id_destino) AS lugares,
                (SELECT COUNT(*) FROM propuestas p WHERE p.id_destino = d.id_destino) AS propuestas
           FROM destinos d WHERE id_destino = ? FOR UPDATE`,
        [id]
      );
      if (!d) throw noEncontrado('pueblo');
      if (d.lugares || d.propuestas) {
        const partes = [d.lugares ? `${d.lugares} lugar(es)` : null, d.propuestas ? `${d.propuestas} propuesta(s) de prestadores` : null].filter(Boolean);
        throw new v.ErrorDatos(`No se puede eliminar "${d.nombre}": tiene ${partes.join(' y ')}. Elimínalos primero (pestañas "Eliminar lugares" y "Propuestas").`);
      }
      // Sus fotos de categorías, textos de pestañas y galerías
      await con.query('DELETE FROM destino_categoria WHERE id_destino = ?', [id]);
      await con.query('DELETE FROM destino_subcategoria WHERE id_destino = ?', [id]);
      await con.query('DELETE FROM imagenes_subcategoria WHERE id_destino = ?', [id]);
      await con.query('DELETE FROM destinos WHERE id_destino = ?', [id]);
      return d;
    });
    for (const url of new Set([d.imagen, d.imagen_portada])) await borrarSubidaPorUrl(url);
    console.log(`[Panel] ${req.usuario.nombre} eliminó el pueblo "${d.nombre}"`);
    res.json({ ok: true, nombre: d.nombre });
  })
);

// ======================================================================= CATEGORÍAS

const PLANTILLAS = ['tarjeta', 'lugar', 'ficha'];

function datosCategoria(b) {
  const nombre = v.texto(b.nombre, { min: 2, max: 60 });
  if (!nombre) throw new v.ErrorDatos('Escribe el nombre de la categoría (de 2 a 60 caracteres).');
  if (!PLANTILLAS.includes(b.plantilla)) throw new v.ErrorDatos('Elige cómo se mostrarán sus lugares.');
  // Acepta ["Nombre", ...] o [{ id_subcategoria, nombre }, ...]
  const secciones = (Array.isArray(b.secciones) ? b.secciones : [])
    .map((s) => (typeof s === 'string' ? { nombre: s } : s || {}))
    .map((s) => ({ id: v.entero(s.id_subcategoria), nombre: v.texto(s.nombre, { max: 80 }) }))
    .filter((s) => s.nombre);
  if (secciones.length === 0) throw new v.ErrorDatos('La categoría necesita al menos una sección (pestaña).');
  if (secciones.length > 10) throw new v.ErrorDatos('Una categoría puede tener hasta 10 secciones.');
  const nombres = secciones.map((s) => s.nombre.toLowerCase());
  if (new Set(nombres).size !== nombres.length) throw new v.ErrorDatos('Hay secciones con el mismo nombre.');
  return { nombre, plantilla: b.plantilla, secciones };
}

// Slug de sección único dentro de su categoría
async function slugSeccionLibre(con, idCategoria, nombre) {
  const base = hacerSlug(nombre) || 'seccion';
  for (let n = 1; ; n++) {
    const candidato = n === 1 ? base : `${base}-${n}`;
    const [[usado]] = await con.query('SELECT 1 FROM subcategorias WHERE id_categoria = ? AND slug = ?', [idCategoria, candidato]);
    if (!usado) return candidato;
  }
}

// Cuántos lugares y propuestas usan cada sección (para no borrar algo que tiene contenido)
async function usoDeSecciones(con, ids) {
  if (!ids.length) return {};
  const [filas] = await con.query(
    `SELECT s.id_subcategoria,
            (SELECT COUNT(*) FROM atractivos a WHERE a.id_subcategoria = s.id_subcategoria) AS lugares,
            (SELECT COUNT(*) FROM propuestas p WHERE p.id_subcategoria = s.id_subcategoria) AS propuestas
       FROM subcategorias s WHERE s.id_subcategoria IN (?)`,
    [ids]
  );
  return Object.fromEntries(filas.map((f) => [f.id_subcategoria, f]));
}

// Borra secciones vacías y lo que cuelga de ellas (textos y galerías por destino)
async function borrarSecciones(con, ids) {
  if (!ids.length) return;
  await con.query('DELETE FROM destino_subcategoria WHERE id_subcategoria IN (?)', [ids]);
  await con.query('DELETE FROM imagenes_subcategoria WHERE id_subcategoria IN (?)', [ids]);
  await con.query('DELETE FROM subcategorias WHERE id_subcategoria IN (?)', [ids]);
}

// Ej.: 'La sección "Textiles" tiene 3 lugar(es) y 1 propuesta(s).'
const motivoEnUso = (nombre, u) => {
  const partes = [u.lugares ? `${u.lugares} lugar(es)` : null, u.propuestas ? `${u.propuestas} propuesta(s)` : null].filter(Boolean);
  return `La sección "${nombre}" tiene ${partes.join(' y ')}.`;
};

router.get(
  '/administrador/categorias',
  soloAdmin,
  conErrores(async (req, res) => {
    const [cats] = await pool.query('SELECT id_categoria, nombre, slug, plantilla, orden FROM categorias ORDER BY orden');
    const [subs] = await pool.query(
      `SELECT s.id_subcategoria, s.id_categoria, s.nombre, s.slug, s.icono, s.orden,
              (SELECT COUNT(*) FROM atractivos a WHERE a.id_subcategoria = s.id_subcategoria) AS lugares,
              (SELECT COUNT(*) FROM propuestas p WHERE p.id_subcategoria = s.id_subcategoria) AS propuestas
         FROM subcategorias s ORDER BY s.id_categoria, s.orden`
    );
    res.json(
      cats.map((c) => {
        const secciones = subs.filter((s) => s.id_categoria === c.id_categoria);
        return { ...c, secciones, lugares: secciones.reduce((n, s) => n + s.lugares, 0) };
      })
    );
  })
);

router.post(
  '/administrador/categorias',
  soloAdmin,
  conErrores(async (req, res) => {
    const d = datosCategoria(req.body);
    const slug = hacerSlug(d.nombre);
    if (!slug) throw new v.ErrorDatos('El nombre de la categoría no es válido.');
    const r = await enTransaccion(async (con) => {
      const [[existe]] = await con.query('SELECT 1 FROM categorias WHERE nombre = ? OR slug = ?', [d.nombre, slug]);
      if (existe) throw new v.ErrorDatos('Ya existe una categoría con ese nombre.');
      const [[{ orden }]] = await con.query('SELECT COALESCE(MAX(orden), 0) + 1 AS orden FROM categorias');
      const [ins] = await con.query('INSERT INTO categorias (nombre, slug, plantilla, orden) VALUES (?, ?, ?, ?)', [d.nombre, slug, d.plantilla, orden]);
      for (let i = 0; i < d.secciones.length; i++) {
        const s = await slugSeccionLibre(con, ins.insertId, d.secciones[i].nombre);
        await con.query('INSERT INTO subcategorias (id_categoria, nombre, slug, orden) VALUES (?, ?, ?, ?)', [ins.insertId, d.secciones[i].nombre, s, i + 1]);
      }
      return { id_categoria: ins.insertId, slug };
    });
    console.log(`[Panel] ${req.usuario.nombre} agregó la categoría "${d.nombre}"`);
    res.status(201).json(r);
  })
);

router.put(
  '/administrador/categorias/:id',
  soloAdmin,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const d = datosCategoria(req.body);
    await enTransaccion(async (con) => {
      const [[cat]] = await con.query('SELECT id_categoria FROM categorias WHERE id_categoria = ? FOR UPDATE', [id]);
      if (!cat) throw noEncontrado('categoría');
      const [[repetida]] = await con.query('SELECT 1 FROM categorias WHERE nombre = ? AND id_categoria <> ?', [d.nombre, id]);
      if (repetida) throw new v.ErrorDatos('Ya existe otra categoría con ese nombre.');
      await con.query('UPDATE categorias SET nombre = ?, plantilla = ? WHERE id_categoria = ?', [d.nombre, d.plantilla, id]);

      const [actuales] = await con.query('SELECT id_subcategoria, nombre FROM subcategorias WHERE id_categoria = ?', [id]);
      const idsActuales = new Set(actuales.map((s) => s.id_subcategoria));
      const quedan = new Set(d.secciones.filter((s) => s.id && idsActuales.has(s.id)).map((s) => s.id));

      // Secciones quitadas: solo si están vacías
      const quitadas = actuales.filter((s) => !quedan.has(s.id_subcategoria));
      const uso = await usoDeSecciones(con, quitadas.map((s) => s.id_subcategoria));
      for (const s of quitadas) {
        const u = uso[s.id_subcategoria];
        if (u && (u.lugares || u.propuestas)) {
          throw new v.ErrorDatos(`${motivoEnUso(s.nombre, u)} No se puede quitar hasta eliminar ese contenido.`);
        }
      }
      await borrarSecciones(con, quitadas.map((s) => s.id_subcategoria));

      // Renombrar/reordenar las que quedan y crear las nuevas
      for (let i = 0; i < d.secciones.length; i++) {
        const s = d.secciones[i];
        if (s.id && idsActuales.has(s.id)) {
          await con.query('UPDATE subcategorias SET nombre = ?, orden = ? WHERE id_subcategoria = ?', [s.nombre, i + 1, s.id]);
        } else {
          const slug = await slugSeccionLibre(con, id, s.nombre);
          await con.query('INSERT INTO subcategorias (id_categoria, nombre, slug, orden) VALUES (?, ?, ?, ?)', [id, s.nombre, slug, i + 1]);
        }
      }
    }).catch((err) => {
      if (err.code === 'ER_DUP_ENTRY') throw new v.ErrorDatos('Hay un nombre repetido. Revisa el nombre de la categoría y de sus secciones.');
      throw err;
    });
    console.log(`[Panel] ${req.usuario.nombre} editó la categoría "${d.nombre}"`);
    res.json({ ok: true });
  })
);

router.delete(
  '/administrador/categorias/:id',
  soloAdmin,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const nombre = await enTransaccion(async (con) => {
      const [[cat]] = await con.query('SELECT nombre FROM categorias WHERE id_categoria = ? FOR UPDATE', [id]);
      if (!cat) throw noEncontrado('categoría');
      const [subs] = await con.query('SELECT id_subcategoria, nombre FROM subcategorias WHERE id_categoria = ?', [id]);
      const uso = await usoDeSecciones(con, subs.map((s) => s.id_subcategoria));
      const ocupadas = subs.filter((s) => uso[s.id_subcategoria]?.lugares || uso[s.id_subcategoria]?.propuestas);
      if (ocupadas.length) {
        throw new v.ErrorDatos(
          `No se puede eliminar "${cat.nombre}" porque todavía tiene contenido. ${ocupadas.map((s) => motivoEnUso(s.nombre, uso[s.id_subcategoria])).join(' ')} Elimina primero esos lugares (pestaña "Eliminar lugares").`
        );
      }
      await borrarSecciones(con, subs.map((s) => s.id_subcategoria));
      await con.query('DELETE FROM destino_categoria WHERE id_categoria = ?', [id]);
      await con.query('DELETE FROM categorias WHERE id_categoria = ?', [id]);
      return cat.nombre;
    });
    console.log(`[Panel] ${req.usuario.nombre} eliminó la categoría "${nombre}"`);
    res.json({ ok: true, nombre });
  })
);

module.exports = router;
