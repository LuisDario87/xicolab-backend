/**
 * Rutas con sesión: catálogo para formularios, panel de administrador y panel de prestador.
 *   GET  /api/v1/catalogo                         -> destinos, categorías/subcategorías y tipos de accesibilidad
 *   POST /api/v1/administrador/atractivos         -> agrega un lugar con foto opcional (multipart; se publica de inmediato)
 *   GET  /api/v1/administrador/atractivos?id_destino&id_subcategoria -> lugares de una sección
 *   DELETE /api/v1/administrador/atractivos/:id   -> elimina un lugar (y sus fotos subidas)
 *   GET  /api/v1/administrador/propuestas         -> propuestas de prestadores
 *   POST /api/v1/administrador/propuestas/:id/aprobar   -> crea el lugar a partir de la propuesta
 *   POST /api/v1/administrador/propuestas/:id/rechazar  { comentario? }
 *   GET  /api/v1/prestador/propuestas             -> mis propuestas
 *   POST /api/v1/prestador/propuestas             -> enviar una propuesta (multipart, foto opcional en carpeta privada)
 *   GET  /api/v1/propuestas/:id/imagen            -> foto privada (administrador o el prestador dueño)
 */
const path = require('path');
const express = require('express');
const pool = require('../db');
const { requiere, requiereCorreoConfirmado } = require('../auth');
const v = require('../validar');
const { recibirImagen, prepararImagen, guardarImagen, borrarImagen, rutaPrivada, publicarImagenPrivada, borrarImagenPrivada } = require('../imagenes');

const router = express.Router();
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// ---------- catálogo (para llenar los formularios) ----------
router.get(
  '/catalogo',
  requiere('administrador', 'prestador'),
  conErrores(async (req, res) => {
    const [[destinos], [categorias], [subcategorias], [tipos]] = await Promise.all([
      pool.query(
        `SELECT d.id_destino, d.nombre, d.slug, d.tiene_portal, e.nombre AS estado
           FROM destinos d JOIN estados e ON e.id_estado = d.id_estado ORDER BY e.nombre, d.nombre`
      ),
      pool.query('SELECT id_categoria, nombre, slug, plantilla FROM categorias ORDER BY orden'),
      pool.query('SELECT id_subcategoria, id_categoria, nombre, slug FROM subcategorias ORDER BY id_categoria, orden'),
      pool.query('SELECT clave, nombre, icono FROM tipos_accesibilidad ORDER BY id_tipo'),
    ]);
    res.json({
      destinos: destinos.map((d) => ({ ...d, tiene_portal: d.tiene_portal === 1 })),
      categorias: categorias.map((c) => ({ ...c, subcategorias: subcategorias.filter((s) => s.id_categoria === c.id_categoria) })),
      accesibilidad: tipos,
    });
  })
);

// ---------- validación común de un lugar ----------
async function validarLugar(body, { soloNegocios = false } = {}) {
  const id_destino = v.entero(body.id_destino);
  const id_subcategoria = v.entero(body.id_subcategoria);
  if (!id_destino) throw new v.ErrorDatos('Elige el destino.');
  if (!id_subcategoria) throw new v.ErrorDatos('Elige la sección.');

  const [[sub]] = await pool.query(
    `SELECT s.id_subcategoria, c.plantilla FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE s.id_subcategoria = ?`,
    [id_subcategoria]
  );
  const [[dest]] = await pool.query('SELECT id_destino FROM destinos WHERE id_destino = ?', [id_destino]);
  if (!sub || !dest) throw new v.ErrorDatos('El destino o la sección no existen.');
  if (soloNegocios && sub.plantilla !== 'tarjeta') throw new v.ErrorDatos('Los prestadores solo pueden proponer negocios (Gastronomía o Servicios Turísticos).');

  const nombre = v.texto(body.nombre, { min: 2, max: 150 });
  const descripcion = v.texto(body.descripcion, { min: 10, max: 5000 });
  if (!nombre) throw new v.ErrorDatos('Escribe el nombre (de 2 a 150 caracteres).');
  if (!descripcion) throw new v.ErrorDatos('Escribe una descripción (mínimo 10 caracteres).');
  const telefono = v.telefono(body.telefono);
  if (telefono === undefined) throw new v.ErrorDatos('El teléfono solo puede tener números, espacios, paréntesis o guiones.');

  const [tipos] = await pool.query('SELECT clave FROM tipos_accesibilidad');
  const validas = new Set(tipos.map((t) => t.clave));
  const accesibilidad = Array.isArray(body.accesibilidad) ? [...new Set(body.accesibilidad.filter((a) => validas.has(a)))] : [];

  let calificacion = null;
  if (body.calificacion !== undefined && body.calificacion !== null && body.calificacion !== '') {
    calificacion = Number(body.calificacion);
    if (!Number.isInteger(calificacion) || calificacion < 0 || calificacion > 5) throw new v.ErrorDatos('La calificación va de 0 a 5 estrellas.');
  }

  return {
    id_destino,
    id_subcategoria,
    plantilla: sub.plantilla,
    nombre,
    descripcion,
    ubicacion: v.opcional(body.ubicacion),
    horarios: v.opcional(body.horarios),
    telefono,
    calificacion,
    fecha_evento: v.opcional(body.fecha_evento, 150),
    tipo_camino: v.opcional(body.tipo_camino, 5000),
    recomendaciones: v.opcional(body.recomendaciones, 5000),
    actividades: v.opcional(body.actividades, 5000),
    accesibilidad,
  };
}

// Crea un atractivo (y su accesibilidad) dentro de una transacción
async function crearAtractivo(con, d, idUsuario) {
  const [[{ siguiente }]] = await con.query(
    'SELECT COALESCE(MAX(orden), 0) + 1 AS siguiente FROM atractivos WHERE id_destino = ? AND id_subcategoria = ?',
    [d.id_destino, d.id_subcategoria]
  );
  const [r] = await con.query(
    `INSERT INTO atractivos (id_destino, id_subcategoria, nombre, descripcion, ubicacion, horarios, telefono, calificacion,
                             fecha_evento, tipo_camino, recomendaciones, actividades, orden, creado_por)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.id_destino, d.id_subcategoria, d.nombre, d.descripcion, d.ubicacion, d.horarios, d.telefono, d.calificacion,
      d.fecha_evento, d.tipo_camino, d.recomendaciones, d.actividades, siguiente, idUsuario]
  );
  if (d.accesibilidad.length) {
    await con.query(
      'INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT ?, id_tipo FROM tipos_accesibilidad WHERE clave IN (?)',
      [r.insertId, d.accesibilidad]
    );
  }
  return r.insertId;
}

async function enTransaccion(fn) {
  const con = await pool.getConnection();
  try {
    await con.beginTransaction();
    const resultado = await fn(con);
    await con.commit();
    return resultado;
  } catch (err) {
    await con.rollback();
    throw err;
  } finally {
    con.release();
  }
}

const duplicado = (err) => {
  if (err.code === 'ER_DUP_ENTRY') throw new v.ErrorDatos('Ya existe un lugar con ese nombre en esa sección de ese destino.');
  throw err;
};

// ---------- administrador ----------
// Recibe un formulario multipart: los campos del lugar + (opcional) "imagen" y "nombre_imagen"
router.post(
  '/administrador/atractivos',
  requiere('administrador'),
  recibirImagen,
  conErrores(async (req, res) => {
    const body = { ...req.body };
    // En multipart, una sola casilla llega como texto y varias como lista
    body.accesibilidad = [].concat(body.accesibilidad || []);
    const datos = await validarLugar(body);

    let img = null;
    if (req.file) {
      const nombreImagen = v.texto(body.nombre_imagen, { max: 255 }) || datos.nombre;
      img = await prepararImagen(req.file, nombreImagen);
      img.alt = nombreImagen;
    }

    try {
      const id = await enTransaccion(async (con) => {
        const idAtractivo = await crearAtractivo(con, datos, req.usuario.id_usuario);
        if (img) {
          await guardarImagen(img); // el archivo se escribe antes de confirmar; si algo falla se borra
          await con.query('INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (?, ?, ?, 1)', [
            idAtractivo,
            img.url,
            img.alt,
          ]);
        }
        return idAtractivo;
      });
      res.status(201).json({ id_atractivo: id, imagen: img?.url || null });
    } catch (err) {
      await borrarImagen(img);
      duplicado(err);
    }
  })
);

// Lugares de una sección de un destino (para el apartado "Eliminar lugares")
router.get(
  '/administrador/atractivos',
  requiere('administrador'),
  conErrores(async (req, res) => {
    const idDestino = v.entero(req.query.id_destino);
    const idSub = v.entero(req.query.id_subcategoria);
    if (!idDestino || !idSub) throw new v.ErrorDatos('Elige el destino y la sección.');
    const [filas] = await pool.query(
      `SELECT a.id_atractivo, a.nombre, a.fecha_creacion, u.nombre AS creado_por,
              (SELECT i.url FROM imagenes_atractivo i WHERE i.id_atractivo = a.id_atractivo ORDER BY i.orden LIMIT 1) AS imagen
         FROM atractivos a LEFT JOIN usuarios u ON u.id_usuario = a.creado_por
        WHERE a.id_destino = ? AND a.id_subcategoria = ?
        ORDER BY a.orden, a.id_atractivo`,
      [idDestino, idSub]
    );
    res.json(filas);
  })
);

// Elimina un lugar con sus fotos y su accesibilidad. No se puede deshacer.
router.delete(
  '/administrador/atractivos/:id',
  requiere('administrador'),
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    if (!id) throw new v.ErrorDatos('Lugar inválido.');
    const { nombre, subidas } = await enTransaccion(async (con) => {
      const [[a]] = await con.query('SELECT nombre FROM atractivos WHERE id_atractivo = ? FOR UPDATE', [id]);
      if (!a) throw Object.assign(new Error('Ese lugar ya no existe.'), { status: 404 });
      const [imgs] = await con.query('SELECT url FROM imagenes_atractivo WHERE id_atractivo = ?', [id]);
      // Primero sus filas relacionadas (por si el usuario de MySQL no tiene permiso para el borrado en cascada)
      await con.query('DELETE FROM atractivo_accesibilidad WHERE id_atractivo = ?', [id]);
      await con.query('DELETE FROM imagenes_atractivo WHERE id_atractivo = ?', [id]);
      await con.query('DELETE FROM atractivos WHERE id_atractivo = ?', [id]); // propuestas.id_atractivo queda en NULL
      return { nombre: a.nombre, subidas: imgs.map((i) => i.url).filter((u) => u.startsWith('/img/subidas/')) };
    });
    // Solo se borran del disco las fotos subidas desde el panel (las originales del diseño se conservan)
    await Promise.all(subidas.map((url) => borrarImagen({ ruta: path.join(__dirname, '../../public', url) })));
    console.log(`[Panel] ${req.usuario.nombre} eliminó el lugar #${id} "${nombre}"`);
    res.json({ ok: true, nombre });
  })
);

router.get(
  '/administrador/propuestas',
  requiere('administrador'),
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      `SELECT p.*, u.nombre AS prestador, u.email AS prestador_email, d.nombre AS destino, s.nombre AS seccion, c.nombre AS categoria
         FROM propuestas p
         JOIN usuarios u ON u.id_usuario = p.id_usuario
         JOIN destinos d ON d.id_destino = p.id_destino
         JOIN subcategorias s ON s.id_subcategoria = p.id_subcategoria
         JOIN categorias c ON c.id_categoria = s.id_categoria
        ORDER BY p.estado = 'pendiente' DESC, p.fecha_creacion DESC`
    );
    // El nombre del archivo privado no se expone: la foto se pide a /propuestas/:id/imagen
    res.json(
      filas.map(({ imagen_archivo, ...p }) => ({
        ...p,
        tiene_imagen: Boolean(imagen_archivo),
        accesibilidad: p.accesibilidad ? p.accesibilidad.split(',') : [],
      }))
    );
  })
);

// Foto privada de una propuesta: solo la ven los administradores y el prestador que la envió
router.get(
  '/propuestas/:id/imagen',
  requiere('administrador', 'prestador'),
  conErrores(async (req, res) => {
    const [[p]] = await pool.query('SELECT id_usuario, imagen_archivo FROM propuestas WHERE id_propuesta = ?', [v.entero(req.params.id)]);
    const esDueno = p && p.id_usuario === req.usuario.id_usuario;
    if (!p || !p.imagen_archivo || (req.usuario.rol !== 'administrador' && !esDueno)) {
      return res.status(404).json({ error: 'Imagen no encontrada' });
    }
    // Privada (solo este navegador la guarda) por 10 minutos: no se vuelve a descargar en cada visita al panel
    res.setHeader('Cache-Control', 'private, max-age=600');
    res.sendFile(rutaPrivada(p.imagen_archivo), (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: 'Imagen no encontrada' });
    });
  })
);

router.post(
  '/administrador/propuestas/:id/aprobar',
  requiere('administrador'),
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    let publicada = null; // copia pública de la foto (se borra si algo falla)
    let archivoPrivado = null;
    try {
      const resultado = await enTransaccion(async (con) => {
        const [[p]] = await con.query('SELECT * FROM propuestas WHERE id_propuesta = ? FOR UPDATE', [id]);
        if (!p) throw Object.assign(new Error('Propuesta no encontrada'), { status: 404 });
        if (p.estado !== 'pendiente') throw new v.ErrorDatos('Esta propuesta ya fue revisada.');
        const datos = await validarLugar({ ...p, accesibilidad: p.accesibilidad ? p.accesibilidad.split(',') : [] });
        const idAtractivo = await crearAtractivo(con, datos, req.usuario.id_usuario);
        // La foto de la propuesta pasa de la carpeta privada a la pública y se liga al nuevo lugar
        if (p.imagen_archivo) {
          archivoPrivado = p.imagen_archivo;
          publicada = await publicarImagenPrivada(p.imagen_archivo).catch(() => null);
          if (publicada) {
            await con.query('INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (?, ?, ?, 1)', [
              idAtractivo,
              publicada.url,
              p.imagen_nombre || p.nombre,
            ]);
          }
        }
        await con.query(
          `UPDATE propuestas SET estado = 'aprobada', id_atractivo = ?, imagen_archivo = NULL, revisado_por = ?, fecha_revision = NOW(), comentario = ?
            WHERE id_propuesta = ?`,
          [idAtractivo, req.usuario.id_usuario, v.opcional(req.body.comentario), id]
        );
        return { id_atractivo: idAtractivo, imagen: publicada?.url || null };
      });
      await borrarImagenPrivada(archivoPrivado); // ya está en la carpeta pública
      res.json(resultado);
    } catch (err) {
      await borrarImagen(publicada);
      duplicado(err);
    }
  })
);

router.post(
  '/administrador/propuestas/:id/rechazar',
  requiere('administrador'),
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const [[p]] = await pool.query('SELECT imagen_archivo FROM propuestas WHERE id_propuesta = ?', [id]);
    const [r] = await pool.query(
      `UPDATE propuestas SET estado = 'rechazada', imagen_archivo = NULL, revisado_por = ?, fecha_revision = NOW(), comentario = ?
        WHERE id_propuesta = ? AND estado = 'pendiente'`,
      [req.usuario.id_usuario, v.opcional(req.body.comentario), id]
    );
    if (!r.affectedRows) throw new v.ErrorDatos('La propuesta no existe o ya fue revisada.');
    await borrarImagenPrivada(p?.imagen_archivo); // la foto de una propuesta rechazada no se conserva
    res.json({ ok: true });
  })
);

// ---------- prestador ----------
router.get(
  '/prestador/propuestas',
  requiere('prestador'),
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      `SELECT p.id_propuesta, p.nombre, p.estado, p.comentario, p.fecha_creacion, p.fecha_revision,
              p.imagen_archivo IS NOT NULL AS tiene_imagen, p.imagen_nombre,
              d.nombre AS destino, d.slug AS destino_slug, s.nombre AS seccion
         FROM propuestas p
         JOIN destinos d ON d.id_destino = p.id_destino
         JOIN subcategorias s ON s.id_subcategoria = p.id_subcategoria
        WHERE p.id_usuario = ? ORDER BY p.fecha_creacion DESC`,
      [req.usuario.id_usuario]
    );
    res.json(filas.map((f) => ({ ...f, tiene_imagen: Boolean(f.tiene_imagen) })));
  })
);

// Recibe multipart: los datos del negocio + (opcional) "imagen" y "nombre_imagen"
router.post(
  '/prestador/propuestas',
  requiere('prestador'),
  requiereCorreoConfirmado,
  recibirImagen,
  conErrores(async (req, res) => {
    const body = { ...req.body, accesibilidad: [].concat(req.body.accesibilidad || []) };
    const d = await validarLugar(body, { soloNegocios: true });
    const [[{ pendientes }]] = await pool.query(
      "SELECT COUNT(*) AS pendientes FROM propuestas WHERE id_usuario = ? AND estado = 'pendiente'",
      [req.usuario.id_usuario]
    );
    if (pendientes >= 5) throw new v.ErrorDatos('Ya tienes 5 propuestas en revisión. Espera a que el equipo las revise.');

    // La foto se guarda en la carpeta PRIVADA hasta que un administrador apruebe la propuesta
    let img = null;
    if (req.file) {
      const nombreImagen = v.texto(body.nombre_imagen, { max: 255 }) || d.nombre;
      img = await prepararImagen(req.file, nombreImagen, { privada: true });
      img.alt = nombreImagen;
      await guardarImagen(img);
    }
    try {
      const [r] = await pool.query(
        `INSERT INTO propuestas (id_usuario, id_destino, id_subcategoria, nombre, descripcion, ubicacion, horarios, telefono, accesibilidad,
                                 imagen_archivo, imagen_nombre)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.usuario.id_usuario, d.id_destino, d.id_subcategoria, d.nombre, d.descripcion, d.ubicacion, d.horarios, d.telefono,
          d.accesibilidad.join(',') || null, img?.archivo || null, img?.alt || null]
      );
      res.status(201).json({ id_propuesta: r.insertId, con_imagen: Boolean(img) });
    } catch (err) {
      await borrarImagen(img);
      throw err;
    }
  })
);

module.exports = router;
