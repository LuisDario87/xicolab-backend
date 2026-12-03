/**
 * Cuentas y sesión
 *   POST /api/v1/auth/registro   { nombre, email, password, prestador? }  -> crea cuenta (usuario o prestador) e inicia sesión
 *   POST /api/v1/auth/login      { email, password }
 *   POST /api/v1/auth/logout
 *   GET  /api/v1/auth/yo         -> usuario de la sesión actual (o null)
 *   POST /api/v1/auth/olvide     { email }            -> manda por correo un enlace para crear contraseña nueva
 *   GET  /api/v1/auth/restablecer/:token              -> { valido } ¿el enlace sigue sirviendo?
 *   POST /api/v1/auth/restablecer { token, password } -> cambia la contraseña y cierra las sesiones abiertas
 *   DELETE /api/v1/auth/cuenta   { password }         -> borra la cuenta propia (y avisa por correo)
 * Las cuentas de administrador NO se crean desde aquí: se crean con `npm run crear-administrador`.
 */
const crypto = require('crypto');
const express = require('express');
const pool = require('../db');
const { cifrar, comparar, iniciarSesion, cerrarSesion, limitarIntentos, requiere, usuarioDeSesion } = require('../auth');
const v = require('../validar');
const { enviarCorreo, urlPublica } = require('../correo');
const { borrarImagenPrivada } = require('../imagenes');

const router = express.Router();
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const publico = (u) => ({ id: u.id_usuario, nombre: u.nombre, email: u.email, rol: u.rol });

router.post(
  '/registro',
  limitarIntentos,
  conErrores(async (req, res) => {
    const nombre = v.texto(req.body.nombre, { min: 2, max: 100 });
    const email = v.email(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!nombre) throw new v.ErrorDatos('Escribe tu nombre (mínimo 2 letras).');
    if (!email) throw new v.ErrorDatos('Escribe un correo válido.');
    if (password.length < 8 || password.length > 72) throw new v.ErrorDatos('La contraseña debe tener entre 8 y 72 caracteres.');
    const rol = req.body.prestador === true ? 'prestador' : 'usuario';

    const [[existe]] = await pool.query('SELECT 1 FROM usuarios WHERE email = ?', [email]);
    if (existe) throw new v.ErrorDatos('Ya existe una cuenta con ese correo. Inicia sesión.');

    const [r] = await pool.query('INSERT INTO usuarios (nombre, email, password_hash, rol, ultimo_acceso) VALUES (?, ?, ?, ?, NOW())', [
      nombre,
      email,
      await cifrar(password),
      rol,
    ]);
    const usuario = { id_usuario: r.insertId, nombre, email, rol };
    iniciarSesion(res, usuario);
    res.status(201).json(publico(usuario));
  })
);

router.post(
  '/login',
  limitarIntentos,
  conErrores(async (req, res) => {
    const email = v.email(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const [[u]] = email ? await pool.query('SELECT * FROM usuarios WHERE email = ?', [email]) : [[null]];
    // Mismo mensaje si no existe el correo o la contraseña es incorrecta (no revela qué correos están registrados)
    if (!u || !u.activo || !(await comparar(password, u.password_hash))) {
      req.registrarFallo();
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }
    req.limpiarIntentos();
    await pool.query('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id_usuario = ?', [u.id_usuario]);
    iniciarSesion(res, u);
    res.json(publico(u));
  })
);

router.post('/logout', (req, res) => {
  cerrarSesion(res);
  res.json({ ok: true });
});

router.get(
  '/yo',
  conErrores(async (req, res) => {
    if (!req.sesion) return res.json(null);
    const u = await usuarioDeSesion(req.sesion);
    if (!u) {
      cerrarSesion(res);
      return res.json(null);
    }
    res.json(publico(u));
  })
);

// ---------------------------------------------------------------- Olvidé mi contraseña
const huella = (token) => crypto.createHash('sha256').update(token).digest('hex');
const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0] || 'Hola';
const MINUTOS_ENLACE = 30;

// Máximo 3 correos de recuperación por cuenta cada hora (además del límite por IP)
const pedidosPorCorreo = new Map();
const puedePedir = (email) => {
  const ahora = Date.now();
  const lista = (pedidosPorCorreo.get(email) || []).filter((t) => ahora - t < 60 * 60 * 1000);
  if (lista.length >= 3) return false;
  pedidosPorCorreo.set(email, [...lista, ahora]);
  return true;
};

const RESPUESTA_OLVIDE = {
  ok: true,
  mensaje: 'Si hay una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva. Revisa tu bandeja de entrada y la carpeta de spam.',
};

router.post(
  '/olvide',
  limitarIntentos,
  conErrores(async (req, res) => {
    req.registrarFallo(); // cuenta para el límite por IP
    const email = v.email(req.body.email);
    if (!email) throw new v.ErrorDatos('Escribe un correo válido.');
    // La respuesta es la misma exista o no la cuenta: así nadie puede averiguar qué correos están registrados
    const [[u]] = await pool.query('SELECT id_usuario, nombre, email, activo FROM usuarios WHERE email = ?', [email]);
    if (!u || !u.activo || !puedePedir(email)) return res.json(RESPUESTA_OLVIDE);

    const token = crypto.randomBytes(32).toString('base64url');
    await pool.query('UPDATE restablecimientos SET usado = TRUE WHERE id_usuario = ? AND usado = FALSE', [u.id_usuario]);
    await pool.query(
      `INSERT INTO restablecimientos (id_usuario, token_hash, expira) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ${MINUTOS_ENLACE} MINUTE))`,
      [u.id_usuario, huella(token)]
    );
    const enlace = `${urlPublica(req)}/restablecer?token=${token}`;
    await enviarCorreo({
      para: u.email,
      asunto: 'Crea una contraseña nueva para XplorA',
      titulo: 'Recupera tu acceso',
      saludo: `Hola, ${primerNombre(u.nombre)}:`,
      parrafos: [
        'Recibimos una solicitud para cambiar la contraseña de tu cuenta de XplorA.',
        `Da clic en el botón para crear una contraseña nueva. El enlace funciona una sola vez y vence en ${MINUTOS_ENLACE} minutos.`,
      ],
      boton: { texto: 'Crear contraseña nueva', url: enlace },
      nota: 'Si tú no pediste este cambio, ignora este correo: tu contraseña actual sigue funcionando.',
    });
    res.json(RESPUESTA_OLVIDE);
  })
);

// Comprueba que un enlace siga siendo válido (para mostrar el formulario o un aviso)
router.get(
  '/restablecer/:token',
  conErrores(async (req, res) => {
    const [[r]] = await pool.query(
      'SELECT 1 FROM restablecimientos WHERE token_hash = ? AND usado = FALSE AND expira > NOW()',
      [huella(String(req.params.token))]
    );
    res.json({ valido: Boolean(r) });
  })
);

router.post(
  '/restablecer',
  limitarIntentos,
  conErrores(async (req, res) => {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 72) throw new v.ErrorDatos('La contraseña debe tener entre 8 y 72 caracteres.');

    const [[r]] = await pool.query(
      `SELECT r.id_restablecimiento, u.id_usuario, u.nombre, u.email
         FROM restablecimientos r JOIN usuarios u ON u.id_usuario = r.id_usuario
        WHERE r.token_hash = ? AND r.usado = FALSE AND r.expira > NOW() AND u.activo = TRUE`,
      [huella(token)]
    );
    if (!r) {
      req.registrarFallo();
      throw new v.ErrorDatos('El enlace ya no es válido (venció o ya se usó). Pide uno nuevo desde "¿Olvidaste tu contraseña?".');
    }
    const hash = await cifrar(password);
    // Se cambia la contraseña, se cierran las sesiones abiertas y el enlace queda usado
    await pool.query('UPDATE usuarios SET password_hash = ?, sesion_valida_desde = NOW() WHERE id_usuario = ?', [hash, r.id_usuario]);
    await pool.query('UPDATE restablecimientos SET usado = TRUE WHERE id_usuario = ?', [r.id_usuario]);
    req.limpiarIntentos();
    cerrarSesion(res);
    await enviarCorreo({
      para: r.email,
      asunto: 'Tu contraseña de XplorA se cambió',
      titulo: 'Contraseña actualizada',
      saludo: `Hola, ${primerNombre(r.nombre)}:`,
      parrafos: [
        'La contraseña de tu cuenta de XplorA se cambió correctamente.',
        'Por seguridad, cerramos la sesión en todos tus dispositivos: entra de nuevo con tu contraseña nueva.',
      ],
      boton: { texto: 'Iniciar sesión', url: `${urlPublica(req)}/login` },
      nota: 'Si tú no hiciste este cambio, pide otro enlace desde "¿Olvidaste tu contraseña?" de inmediato.',
    });
    res.json({ ok: true });
  })
);

// ---------------------------------------------------------------- Borrar mi cuenta
router.delete(
  '/cuenta',
  requiere(),
  limitarIntentos,
  conErrores(async (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const [[u]] = await pool.query('SELECT id_usuario, nombre, email, rol, password_hash FROM usuarios WHERE id_usuario = ?', [req.usuario.id_usuario]);
    if (!u || !(await comparar(password, u.password_hash))) {
      req.registrarFallo();
      throw new v.ErrorDatos('La contraseña no es correcta.');
    }
    if (u.rol === 'administrador') {
      const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM usuarios WHERE rol = 'administrador' AND activo = TRUE");
      if (n <= 1) throw new v.ErrorDatos('Eres el único administrador: crea otra cuenta de administrador antes de borrar la tuya.');
    }

    const con = await pool.getConnection();
    let fotosPrivadas = [];
    try {
      await con.beginTransaction();
      const [props] = await con.query('SELECT imagen_archivo FROM propuestas WHERE id_usuario = ? AND imagen_archivo IS NOT NULL', [u.id_usuario]);
      fotosPrivadas = props.map((p) => p.imagen_archivo);
      // Sus opiniones, propuestas y enlaces de recuperación se borran con la cuenta.
      // Los lugares que agregó o aprobó se quedan (solo pierden quién los creó).
      await con.query('DELETE FROM opiniones WHERE id_usuario = ?', [u.id_usuario]);
      await con.query('DELETE FROM propuestas WHERE id_usuario = ?', [u.id_usuario]);
      await con.query('DELETE FROM restablecimientos WHERE id_usuario = ?', [u.id_usuario]);
      await con.query('DELETE FROM usuarios WHERE id_usuario = ?', [u.id_usuario]);
      await con.commit();
    } catch (err) {
      await con.rollback();
      throw err;
    } finally {
      con.release();
    }
    for (const archivo of fotosPrivadas) await borrarImagenPrivada(archivo);
    cerrarSesion(res);
    req.limpiarIntentos();
    console.log(`[Cuenta] Se borró la cuenta #${u.id_usuario} (${u.rol}) a petición de su dueño`);
    await enviarCorreo({
      para: u.email,
      asunto: 'Tu cuenta de XplorA fue eliminada',
      titulo: 'Cuenta eliminada',
      saludo: `Hola, ${primerNombre(u.nombre)}:`,
      parrafos: [
        'Tal como lo pediste, eliminamos tu cuenta de XplorA junto con tus opiniones y propuestas.',
        'Gracias por haber sido parte de XplorA. Puedes seguir usando la app sin cuenta cuando quieras.',
      ],
      nota: 'Si tú no pediste esto, responde a este correo para avisarnos.',
    });
    res.json({ ok: true });
  })
);

module.exports = router;
