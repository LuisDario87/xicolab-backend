/**
 * Calificaciones y comentarios.
 *   GET    /api/v1/atractivos/:id/opiniones        -> público: resumen y opiniones visibles (+ "mia" si hay sesión)
 *   PUT    /api/v1/atractivos/:id/mi-opinion       { calificacion 1-5, comentario? }  -> crea o actualiza la mía
 *   DELETE /api/v1/atractivos/:id/mi-opinion       -> borra la mía
 *   GET    /api/v1/administrador/opiniones         -> últimas opiniones (moderación)
 *   POST   /api/v1/administrador/opiniones/:id/ocultar | /mostrar
 */
const express = require('express');
const pool = require('../db');
const { requiere, requiereCorreoConfirmado } = require('../auth');
const v = require('../validar');

const router = express.Router();
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// "Luis Darío Mendoza" -> "Luis M."  (nunca se muestra el correo)
const autor = (nombre) => {
  const partes = String(nombre || '').trim().split(/\s+/);
  return partes.length > 1 ? `${partes[0]} ${partes[partes.length > 2 ? 2 : 1][0].toUpperCase()}.` : partes[0] || 'Anónimo';
};

const atractivoExiste = async (id) => {
  const [[a]] = await pool.query('SELECT id_atractivo FROM atractivos WHERE id_atractivo = ? AND activo = TRUE', [id]);
  if (!a) throw Object.assign(new Error('Ese lugar no existe.'), { status: 404 });
};

router.get(
  '/atractivos/:id/opiniones',
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    if (!id) throw new v.ErrorDatos('Lugar inválido.');
    await atractivoExiste(id);
    const [filas] = await pool.query(
      `SELECT o.id_opinion, o.id_usuario, o.calificacion, o.comentario, o.visible, o.fecha_creacion, o.fecha_actualizacion, u.nombre
         FROM opiniones o JOIN usuarios u ON u.id_usuario = o.id_usuario
        WHERE o.id_atractivo = ? AND (o.visible = TRUE OR o.id_usuario = ?)
        ORDER BY o.fecha_actualizacion DESC`,
      [id, req.sesion?.id ?? 0]
    );
    const visibles = filas.filter((f) => f.visible);
    const total = visibles.length;
    const promedio = total ? Math.round((visibles.reduce((s, f) => s + f.calificacion, 0) / total) * 10) / 10 : null;
    const mia = req.sesion ? filas.find((f) => f.id_usuario === req.sesion.id) : null;
    res.json({
      total,
      promedio,
      mia: mia ? { calificacion: mia.calificacion, comentario: mia.comentario, oculta: !mia.visible } : null,
      opiniones: visibles.map((f) => ({
        id: f.id_opinion,
        autor: autor(f.nombre),
        calificacion: f.calificacion,
        comentario: f.comentario,
        fecha: f.fecha_actualizacion,
        editada: +new Date(f.fecha_actualizacion) - +new Date(f.fecha_creacion) > 60000,
        es_mia: f.id_usuario === req.sesion?.id,
      })),
    });
  })
);

router.put(
  '/atractivos/:id/mi-opinion',
  requiere(),
  requiereCorreoConfirmado,
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    if (!id) throw new v.ErrorDatos('Lugar inválido.');
    const calificacion = Number(req.body.calificacion);
    if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) throw new v.ErrorDatos('Elige de 1 a 5 estrellas.');
    const comentario = v.opcional(req.body.comentario, 1000);
    if (req.body.comentario && String(req.body.comentario).trim().length > 1000) throw new v.ErrorDatos('El comentario puede tener hasta 1000 caracteres.');
    await atractivoExiste(id);
    // Si ya tenía opinión se actualiza (una por persona por lugar). Si estaba oculta, sigue oculta.
    await pool.query(
      `INSERT INTO opiniones (id_atractivo, id_usuario, calificacion, comentario) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE calificacion = VALUES(calificacion), comentario = VALUES(comentario)`,
      [id, req.usuario.id_usuario, calificacion, comentario]
    );
    res.json({ ok: true });
  })
);

router.delete(
  '/atractivos/:id/mi-opinion',
  requiere(),
  conErrores(async (req, res) => {
    const id = v.entero(req.params.id);
    const [r] = await pool.query('DELETE FROM opiniones WHERE id_atractivo = ? AND id_usuario = ?', [id, req.usuario.id_usuario]);
    if (!r.affectedRows) throw Object.assign(new Error('No tienes una opinión en este lugar.'), { status: 404 });
    res.json({ ok: true });
  })
);

// ---------- moderación (administrador) ----------
router.get(
  '/administrador/opiniones',
  requiere('administrador'),
  conErrores(async (req, res) => {
    const [filas] = await pool.query(
      `SELECT o.id_opinion, o.calificacion, o.comentario, o.visible, o.fecha_actualizacion,
              u.nombre AS usuario, u.email, a.nombre AS lugar, d.nombre AS destino
         FROM opiniones o
         JOIN usuarios u ON u.id_usuario = o.id_usuario
         JOIN atractivos a ON a.id_atractivo = o.id_atractivo
         JOIN destinos d ON d.id_destino = a.id_destino
        ORDER BY o.fecha_actualizacion DESC LIMIT 200`
    );
    res.json(filas.map((f) => ({ ...f, visible: f.visible === 1 })));
  })
);

for (const [accion, visible] of [['ocultar', false], ['mostrar', true]]) {
  router.post(
    `/administrador/opiniones/:id/${accion}`,
    requiere('administrador'),
    conErrores(async (req, res) => {
      const [r] = await pool.query('UPDATE opiniones SET visible = ?, fecha_actualizacion = fecha_actualizacion WHERE id_opinion = ?', [visible, v.entero(req.params.id)]);
      if (!r.affectedRows) throw Object.assign(new Error('Esa opinión no existe.'), { status: 404 });
      res.json({ ok: true });
    })
  );
}

module.exports = router;
