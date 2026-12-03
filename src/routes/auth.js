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
 *   POST /api/v1/auth/verificar  { token }            -> confirma el correo con el enlace que se mandó al registrarse
 *   POST /api/v1/auth/verificar/reenviar              -> vuelve a mandar el enlace de confirmación
 *   PUT  /api/v1/auth/contrasena { actual, nueva }    -> cambia la contraseña (cierra las demás sesiones)
 *   PUT  /api/v1/auth/perfil     { nombre }           -> cambia el nombre que se muestra
 * Las cuentas de administrador NO se crean desde aquí: se crean con `npm run crear-administrador`.
 */
const crypto = require('crypto');
const express = require('express');
const pool = require('../db');
const { cifrar, comparar, iniciarSesion, cerrarSesion, limitarIntentos, requiere, usuarioDeSesion, correoConfirmado } = require('../auth');
const v = require('../validar');
const { enviarCorreo, urlPublica } = require('../correo');
const { borrarImagenPrivada } = require('../imagenes');

const router = express.Router();
// Hash de una contraseña al azar (nadie la conoce), creado una vez al arrancar
const HASH_FALSO = require('bcryptjs').hashSync(crypto.randomBytes(16).toString('hex'), 10);
const conErrores = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const publico = (u) => ({ id: u.id_usuario, nombre: u.nombre, email: u.email, rol: u.rol, verificado: correoConfirmado(u) });

// Utilidades de los enlaces por correo (solo se guarda la huella SHA-256 del enlace)
const huella = (token) => crypto.createHash('sha256').update(token).digest('hex');
const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0] || 'Hola';
const MINUTOS_ENLACE = 30;
const HORAS_CONFIRMAR = 24;

// Máximo 3 correos de cada tipo por cuenta cada hora (además del límite por IP)
const pedidosPorCorreo = new Map();
const puedePedir = (clave) => {
  const ahora = Date.now();
  const lista = (pedidosPorCorreo.get(clave) || []).filter((t) => ahora - t < 60 * 60 * 1000);
  if (lista.length >= 3) return false;
  pedidosPorCorreo.set(clave, [...lista, ahora]);
  return true;
};

// Crea un enlace de un solo uso (invalida los anteriores del mismo tipo) y devuelve el token
async function crearEnlace(idUsuario, tipo, minutos) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query('UPDATE restablecimientos SET usado = TRUE WHERE id_usuario = ? AND tipo = ? AND usado = FALSE', [idUsuario, tipo]);
  await pool.query(
    `INSERT INTO restablecimientos (id_usuario, tipo, token_hash, expira) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ${Number(minutos)} MINUTE))`,
    [idUsuario, tipo, huella(token)]
  );
  return token;
}

// Correo de "confirma tu correo"
async function enviarConfirmacion(req, u) {
  const token = await crearEnlace(u.id_usuario, 'correo', HORAS_CONFIRMAR * 60);
  await enviarCorreo({
    para: u.email,
    asunto: 'Confirma tu correo para XplorA',
    titulo: '¡Bienvenido a XplorA!',
    saludo: `Hola, ${primerNombre(u.nombre)}:`,
    parrafos: [
      'Gracias por crear tu cuenta en XplorA, turismo inclusivo.',
      `Para poder publicar opiniones${u.rol === 'prestador' ? ' y proponer tu negocio' : ''}, confirma que este correo es tuyo. El enlace vence en ${HORAS_CONFIRMAR} horas.`,
    ],
    boton: { texto: 'Confirmar mi correo', url: `${urlPublica(req)}/verificar?token=${token}` },
    nota: 'Si tú no creaste esta cuenta, ignora este correo.',
  });
}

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
    const usuario = { id_usuario: r.insertId, nombre, email, rol, email_verificado: false };
    iniciarSesion(res, usuario);
    await enviarConfirmacion(req, usuario);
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
    // Si el correo no existe se compara igual contra un hash falso: así la respuesta tarda lo mismo
    // y nadie puede averiguar qué correos están registrados midiendo el tiempo
    const correcta = await comparar(password, u?.password_hash || HASH_FALSO);
    if (!u || !u.activo || !correcta) {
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
    if (!u || !u.activo || !puedePedir(`contrasena:${email}`)) return res.json(RESPUESTA_OLVIDE);

    const token = await crearEnlace(u.id_usuario, 'contrasena', MINUTOS_ENLACE);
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
      "SELECT 1 FROM restablecimientos WHERE token_hash = ? AND tipo = 'contrasena' AND usado = FALSE AND expira > NOW()",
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
        WHERE r.token_hash = ? AND r.tipo = 'contrasena' AND r.usado = FALSE AND r.expira > NOW() AND u.activo = TRUE`,
      [huella(token)]
    );
    if (!r) {
      req.registrarFallo();
      throw new v.ErrorDatos('El enlace ya no es válido (venció o ya se usó). Pide uno nuevo desde "¿Olvidaste tu contraseña?".');
    }
    const hash = await cifrar(password);
    // Se cambia la contraseña, se cierran las sesiones abiertas y el enlace queda usado.
    // Abrir el enlace prueba que el correo es suyo: también queda confirmado.
    await pool.query('UPDATE usuarios SET password_hash = ?, sesion_valida_desde = NOW(), email_verificado = TRUE WHERE id_usuario = ?', [hash, r.id_usuario]);
    await pool.query("UPDATE restablecimientos SET usado = TRUE WHERE id_usuario = ? AND tipo = 'contrasena'", [r.id_usuario]);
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

// ---------------------------------------------------------------- Confirmar correo
router.post(
  '/verificar',
  limitarIntentos,
  conErrores(async (req, res) => {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    const [[r]] = await pool.query(
      `SELECT r.id_restablecimiento, r.id_usuario FROM restablecimientos r JOIN usuarios u ON u.id_usuario = r.id_usuario
        WHERE r.token_hash = ? AND r.tipo = 'correo' AND r.usado = FALSE AND r.expira > NOW() AND u.activo = TRUE`,
      [huella(token)]
    );
    if (!r) {
      req.registrarFallo();
      throw new v.ErrorDatos('El enlace ya no es válido (venció o ya se usó). Entra a "Mi cuenta" para pedir otro.');
    }
    await pool.query('UPDATE usuarios SET email_verificado = TRUE WHERE id_usuario = ?', [r.id_usuario]);
    await pool.query("UPDATE restablecimientos SET usado = TRUE WHERE id_usuario = ? AND tipo = 'correo'", [r.id_usuario]);
    res.json({ ok: true });
  })
);

router.post(
  '/verificar/reenviar',
  requiere(),
  conErrores(async (req, res) => {
    if (correoConfirmado(req.usuario)) return res.json({ ok: true, yaConfirmado: true });
    if (!puedePedir(`correo:${req.usuario.id_usuario}`)) {
      return res.status(429).json({ error: 'Ya te enviamos varios correos. Espera una hora antes de pedir otro y revisa tu carpeta de spam.' });
    }
    await enviarConfirmacion(req, req.usuario);
    res.json({ ok: true });
  })
);

// ---------------------------------------------------------------- Mi cuenta: contraseña y nombre
router.put(
  '/contrasena',
  requiere(),
  limitarIntentos,
  conErrores(async (req, res) => {
    const actual = typeof req.body.actual === 'string' ? req.body.actual : '';
    const nueva = typeof req.body.nueva === 'string' ? req.body.nueva : '';
    if (nueva.length < 8 || nueva.length > 72) throw new v.ErrorDatos('La contraseña nueva debe tener entre 8 y 72 caracteres.');
    const [[u]] = await pool.query('SELECT password_hash FROM usuarios WHERE id_usuario = ?', [req.usuario.id_usuario]);
    if (!u || !(await comparar(actual, u.password_hash))) {
      req.registrarFallo();
      throw new v.ErrorDatos('Tu contraseña actual no es correcta.');
    }
    if (actual === nueva) throw new v.ErrorDatos('La contraseña nueva debe ser distinta a la actual.');
    req.limpiarIntentos();
    // Se cierran las sesiones de los demás dispositivos; esta se renueva para que sigas dentro
    const desde = Math.floor(Date.now() / 1000);
    await pool.query('UPDATE usuarios SET password_hash = ?, sesion_valida_desde = FROM_UNIXTIME(?) WHERE id_usuario = ?', [
      await cifrar(nueva),
      desde,
      req.usuario.id_usuario,
    ]);
    await pool.query("UPDATE restablecimientos SET usado = TRUE WHERE id_usuario = ? AND tipo = 'contrasena'", [req.usuario.id_usuario]);
    iniciarSesion(res, req.usuario);
    await enviarCorreo({
      para: req.usuario.email,
      asunto: 'Tu contraseña de XplorA se cambió',
      titulo: 'Contraseña actualizada',
      saludo: `Hola, ${primerNombre(req.usuario.nombre)}:`,
      parrafos: [
        'Cambiaste la contraseña de tu cuenta de XplorA desde "Mi cuenta".',
        'Por seguridad, cerramos la sesión en tus otros dispositivos.',
      ],
      nota: 'Si tú no hiciste este cambio, pide un enlace desde "¿Olvidaste tu contraseña?" de inmediato.',
    });
    res.json({ ok: true });
  })
);

router.put(
  '/perfil',
  requiere(),
  conErrores(async (req, res) => {
    const nombre = v.texto(req.body.nombre, { min: 2, max: 100 });
    if (!nombre) throw new v.ErrorDatos('Escribe tu nombre (mínimo 2 letras).');
    await pool.query('UPDATE usuarios SET nombre = ? WHERE id_usuario = ?', [nombre, req.usuario.id_usuario]);
    res.json(publico({ ...req.usuario, nombre }));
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
