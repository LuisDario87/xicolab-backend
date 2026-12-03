/**
 * API pública de solo lectura para la PWA.
 *   GET /api/v1/estados                 -> los 32 estados
 *   GET /api/v1/estados/:slug           -> un estado con sus textos y sus destinos
 *   GET /api/v1/destinos                -> todos los destinos (con su estado)
 *   GET /api/v1/destinos/:slug          -> un destino con categorías, subcategorías y atractivos
 */
const express = require('express');
const pool = require('../db');

const router = express.Router();

// Envuelve los handlers async para mandar los errores al manejador común
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const aBool = (v) => v === 1 || v === true;

// Un estado tiene página si se marcó como publicado o si ya tiene algún pueblo publicado
const PORTAL_ESTADO = `(e.tiene_portal OR EXISTS (SELECT 1 FROM destinos dp WHERE dp.id_estado = e.id_estado AND dp.tiene_portal))`;

router.get(
  '/estados',
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      `SELECT e.nombre, e.slug, e.imagen, ${PORTAL_ESTADO} AS tiene_portal FROM estados e ORDER BY e.nombre`
    );
    res.json(filas.map((e) => ({ ...e, tiene_portal: aBool(e.tiene_portal) })));
  })
);

router.get(
  '/estados/:slug',
  conErrores(async (req, res) => {
    const [[estado]] = await pool.query(
      `SELECT e.id_estado, e.nombre, e.slug, e.imagen, e.resumen, e.descripcion, e.imagen_portada, e.latitud, e.longitud,
              ${PORTAL_ESTADO} AS tiene_portal
         FROM estados e WHERE e.slug = ?`,
      [req.params.slug]
    );
    if (!estado) return res.status(404).json({ error: 'Estado no encontrado' });
    const [destinos] = await pool.query(
      'SELECT nombre, slug, imagen, tiene_portal, destacado FROM destinos WHERE id_estado = ? ORDER BY nombre',
      [estado.id_estado]
    );
    const { id_estado, ...datos } = estado;
    res.json({
      ...datos,
      tiene_portal: aBool(estado.tiene_portal),
      destinos: destinos.map((d) => ({ ...d, tiene_portal: aBool(d.tiene_portal), destacado: aBool(d.destacado) })),
    });
  })
);

router.get(
  '/destinos',
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      `SELECT d.nombre, d.slug, d.imagen, d.tiene_portal, d.destacado,
              e.nombre AS estado, e.slug AS estado_slug
         FROM destinos d JOIN estados e ON e.id_estado = d.id_estado
        ORDER BY d.nombre`
    );
    res.json(filas.map((d) => ({ ...d, tiene_portal: aBool(d.tiene_portal), destacado: aBool(d.destacado) })));
  })
);

router.get(
  '/destinos/:slug',
  conErrores(async (req, res) => {
    const [[destino]] = await pool.query(
      `SELECT d.id_destino, d.nombre, d.nombre_corto, d.slug, d.resumen, d.descripcion, d.imagen, d.imagen_portada,
              d.latitud, d.longitud, d.tiene_portal, e.nombre AS estado, e.slug AS estado_slug
         FROM destinos d JOIN estados e ON e.id_estado = d.id_estado
        WHERE d.slug = ?`,
      [req.params.slug]
    );
    if (!destino) return res.status(404).json({ error: 'Destino no encontrado' });
    const id = destino.id_destino;

    const [[categorias], [subcategorias], [atractivos], [imagenes], [accesos], [galerias], [tipos], [resenas]] = await Promise.all([
      // Fotos propias de este destino. Si no tiene, se usa la foto "general" de la categoría
      // (por ahora, la del primer pueblo que tenga una: Xicotepec) y, si tampoco hay, la portada del destino.
      pool.query(
        `SELECT c.id_categoria, c.nombre, c.slug, c.plantilla, dc.imagen, dc.imagen_portada,
                (SELECT g.imagen FROM destino_categoria g
                  WHERE g.id_categoria = c.id_categoria AND g.imagen IS NOT NULL ORDER BY g.id_destino LIMIT 1) AS imagen_general,
                (SELECT g.imagen_portada FROM destino_categoria g
                  WHERE g.id_categoria = c.id_categoria AND g.imagen_portada IS NOT NULL ORDER BY g.id_destino LIMIT 1) AS portada_general
           FROM categorias c
           LEFT JOIN destino_categoria dc ON dc.id_categoria = c.id_categoria AND dc.id_destino = ?
          ORDER BY c.orden`,
        [id]
      ),
      pool.query(
        `SELECT s.id_subcategoria, s.id_categoria, s.nombre, s.slug, s.icono, ds.titulo_seccion, ds.introduccion
           FROM subcategorias s
           LEFT JOIN destino_subcategoria ds ON ds.id_subcategoria = s.id_subcategoria AND ds.id_destino = ?
          ORDER BY s.id_categoria, s.orden`,
        [id]
      ),
      pool.query(
        `SELECT id_atractivo, id_subcategoria, nombre, encabezado, descripcion, ubicacion, latitud, longitud,
                horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades
           FROM atractivos WHERE id_destino = ? AND activo = TRUE ORDER BY id_subcategoria, orden`,
        [id]
      ),
      pool.query(
        `SELECT i.id_atractivo, i.url, i.texto_alternativo
           FROM imagenes_atractivo i JOIN atractivos a ON a.id_atractivo = i.id_atractivo
          WHERE a.id_destino = ? ORDER BY i.id_atractivo, i.orden`,
        [id]
      ),
      pool.query(
        `SELECT aa.id_atractivo, t.clave
           FROM atractivo_accesibilidad aa
           JOIN tipos_accesibilidad t ON t.id_tipo = aa.id_tipo
           JOIN atractivos a ON a.id_atractivo = aa.id_atractivo
          WHERE a.id_destino = ? ORDER BY t.id_tipo`,
        [id]
      ),
      pool.query('SELECT id_subcategoria, url FROM imagenes_subcategoria WHERE id_destino = ? ORDER BY id_subcategoria, orden', [id]),
      pool.query('SELECT clave, nombre, icono FROM tipos_accesibilidad ORDER BY id_tipo'),
      // Resumen de opiniones visibles de cada lugar
      pool.query(
        `SELECT o.id_atractivo, COUNT(*) AS total, ROUND(AVG(o.calificacion), 1) AS promedio
           FROM opiniones o JOIN atractivos a ON a.id_atractivo = o.id_atractivo
          WHERE a.id_destino = ? AND o.visible = TRUE
          GROUP BY o.id_atractivo`,
        [id]
      ).catch((err) => (err.code === 'ER_NO_SUCH_TABLE' ? [[]] : Promise.reject(err))), // si aún no se aplica la migración 005, sin opiniones
    ]);
    const resenaPor = Object.fromEntries(resenas.map((r) => [r.id_atractivo, { total: r.total, promedio: Number(r.promedio) }]));

    // Agrupar en memoria (son pocas filas)
    const agrupar = (filas, clave) =>
      filas.reduce((m, f) => {
        (m[f[clave]] = m[f[clave]] || []).push(f);
        return m;
      }, {});
    const imgsPor = agrupar(imagenes, 'id_atractivo');
    const accPor = agrupar(accesos, 'id_atractivo');
    const atrPor = agrupar(atractivos, 'id_subcategoria');
    const galPor = agrupar(galerias, 'id_subcategoria');
    const subPor = agrupar(subcategorias, 'id_categoria');

    res.json({
      destino: {
        nombre: destino.nombre,
        nombre_corto: destino.nombre_corto || destino.nombre,
        slug: destino.slug,
        resumen: destino.resumen,
        descripcion: destino.descripcion,
        imagen: destino.imagen,
        imagen_portada: destino.imagen_portada,
        latitud: destino.latitud,
        longitud: destino.longitud,
        tiene_portal: aBool(destino.tiene_portal),
        estado: { nombre: destino.estado, slug: destino.estado_slug },
      },
      accesibilidad: Object.fromEntries(tipos.map((t) => [t.clave, { nombre: t.nombre, icono: t.icono }])),
      categorias: categorias.map((c) => ({
        nombre: c.nombre,
        slug: c.slug,
        imagen: c.imagen || c.imagen_general || destino.imagen_portada || destino.imagen,
        imagen_portada: c.imagen_portada || c.portada_general || c.imagen_general || destino.imagen_portada || destino.imagen,
        plantilla: c.plantilla,
        subcategorias: (subPor[c.id_categoria] || []).map((s) => ({
          nombre: s.nombre,
          slug: s.slug,
          titulo_seccion: s.titulo_seccion || s.nombre,
          introduccion: s.introduccion,
          icono: s.icono,
          galeria: (galPor[s.id_subcategoria] || []).map((g) => g.url),
          atractivos: (atrPor[s.id_subcategoria] || []).map(({ id_subcategoria, ...a }) => ({
            ...a,
            imagenes: (imgsPor[a.id_atractivo] || []).map((i) => ({ url: i.url, alt: i.texto_alternativo })),
            accesibilidad: (accPor[a.id_atractivo] || []).map((x) => x.clave),
            opiniones: resenaPor[a.id_atractivo] || { total: 0, promedio: null },
          })),
        })),
      })),
    });
  })
);

module.exports = router;
