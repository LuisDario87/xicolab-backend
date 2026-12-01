/**
 * API pública de solo lectura para la PWA.
 *   GET /api/v1/estados                 -> los 32 estados
 *   GET /api/v1/destinos                -> todos los destinos (con su estado)
 *   GET /api/v1/destinos/:slug          -> un destino con categorías, subcategorías y atractivos
 */
const express = require('express');
const pool = require('../db');

const router = express.Router();

// Envuelve los handlers async para mandar los errores al manejador común
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const aBool = (v) => v === 1 || v === true;

router.get(
  '/estados',
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      'SELECT nombre, slug, imagen, tiene_portal FROM estados ORDER BY nombre'
    );
    res.json(filas.map((e) => ({ ...e, tiene_portal: aBool(e.tiene_portal) })));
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
      `SELECT d.id_destino, d.nombre, d.slug, d.descripcion, d.imagen, d.imagen_portada,
              d.latitud, d.longitud, d.tiene_portal, e.nombre AS estado, e.slug AS estado_slug
         FROM destinos d JOIN estados e ON e.id_estado = d.id_estado
        WHERE d.slug = ?`,
      [req.params.slug]
    );
    if (!destino) return res.status(404).json({ error: 'Destino no encontrado' });
    const id = destino.id_destino;

    const [[categorias], [subcategorias], [atractivos], [imagenes], [accesos], [galerias], [tipos]] = await Promise.all([
      pool.query('SELECT id_categoria, nombre, slug, imagen, imagen_portada, plantilla FROM categorias ORDER BY orden'),
      pool.query(
        'SELECT id_subcategoria, id_categoria, nombre, slug, titulo_seccion, introduccion, icono FROM subcategorias ORDER BY id_categoria, orden'
      ),
      pool.query(
        `SELECT id_atractivo, id_subcategoria, nombre, encabezado, descripcion, ubicacion, latitud, longitud,
                horarios, telefono, fecha_evento, tipo_camino, recomendaciones, actividades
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
    ]);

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
        slug: destino.slug,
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
        imagen: c.imagen,
        imagen_portada: c.imagen_portada,
        plantilla: c.plantilla,
        subcategorias: (subPor[c.id_categoria] || []).map((s) => ({
          nombre: s.nombre,
          slug: s.slug,
          titulo_seccion: s.titulo_seccion,
          introduccion: s.introduccion,
          icono: s.icono,
          galeria: (galPor[s.id_subcategoria] || []).map((g) => g.url),
          atractivos: (atrPor[s.id_subcategoria] || []).map(({ id_subcategoria, ...a }) => ({
            ...a,
            imagenes: (imgsPor[a.id_atractivo] || []).map((i) => ({ url: i.url, alt: i.texto_alternativo })),
            accesibilidad: (accPor[a.id_atractivo] || []).map((x) => x.clave),
          })),
        })),
      })),
    });
  })
);

module.exports = router;
