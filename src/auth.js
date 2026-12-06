/**
 * Sesiones y roles.
 * - La sesión es un token JWT firmado, guardado en una cookie httpOnly (JavaScript no la puede leer).
 * - Las contraseñas se cifran con bcrypt.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const COOKIE = 'xplora_sesion';
// 30 días: así la sesión sigue abierta en la PWA aunque el usuario pase días sin internet
// (lo que envíe sin conexión se manda con esta sesión al volver la señal)
const DURACION_DIAS = 30;

let SECRETO = process.env.JWT_SECRET;
if (!SECRETO || SECRETO.length < 32) {
  SECRETO = crypto.randomBytes(48).toString('hex');
  console.warn('[Auth] JWT_SECRET no está en .env: se usará uno temporal (las sesiones se cerrarán al reiniciar el servidor).');
}

// Costo 10: el valor recomendado por defecto (≈70 ms). Las contraseñas cifradas antes con costo 12
// siguen funcionando, porque el costo va guardado dentro de cada hash.
const cifrar = (password) => bcrypt.hash(password, 10);
const comparar = (password, hash) => bcrypt.compare(password, hash);

function iniciarSesion(res, usuario) {
  const token = jwt.sign({ id: usuario.id_usuario, rol: usuario.rol }, SECRETO, { algorithm: 'HS256', expiresIn: `${DURACION_DIAS}d` });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Con HTTPS (túnel u hosting) la cookie solo viaja cifrada
    secure: process.env.NODE_ENV === 'production' || Boolean(res.req?.secure),
    maxAge: DURACION_DIAS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function cerrarSesion(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

// Lee la sesión (si existe) y la deja en req.sesion = { id, rol }
function leerSesion(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    try {
      const datos = jwt.verify(token, SECRETO, { algorithms: ['HS256'] });
      req.sesion = { id: datos.id, rol: datos.rol, iat: datos.iat };
    } catch {
      cerrarSesion(res); // token vencido o alterado
    }
  }
  next();
}

// Carga el usuario de la sesión y comprueba que la sesión siga siendo válida:
// la cuenta existe, está activa y la sesión se inició después del último cambio de contraseña.
// Devuelve el usuario o null.
async function usuarioDeSesion(sesion) {
  if (!sesion) return null;
  const pool = require('./db');
  // SELECT * para funcionar aunque falte alguna migración (008: sesion_valida_desde, 009: email_verificado)
  const [[fila]] = await pool.query('SELECT * FROM usuarios WHERE id_usuario = ?', [sesion.id]);
  if (!fila || !fila.activo) return null;
  const { password_hash, ...u } = fila; // eslint-disable-line no-unused-vars
  if (u.sesion_valida_desde && sesion.iat * 1000 < new Date(u.sesion_valida_desde).getTime()) return null;
  return u;
}

// ¿La cuenta ya confirmó su correo? (si la migración 009 no está aplicada, se considera confirmada)
const correoConfirmado = (u) => u.email_verificado === undefined || Boolean(u.email_verificado);

// Va después de requiere(): para publicar opiniones o proponer negocios hay que confirmar el correo
function requiereCorreoConfirmado(req, res, next) {
  if (correoConfirmado(req.usuario)) return next();
  res.status(403).json({
    error: 'Primero confirma tu correo: abre el enlace que te enviamos. Si no te llegó, puedes pedir otro en "Mi cuenta".',
    codigo: 'CORREO_SIN_CONFIRMAR',
  });
}

// Exige sesión iniciada y, opcionalmente, uno de los roles indicados.
// El rol se vuelve a leer de la base: si a alguien le quitan el permiso, aplica de inmediato.
const requiere = (...roles) => async (req, res, next) => {
  try {
    if (!req.sesion) return res.status(401).json({ error: 'Inicia sesión para continuar' });
    const u = await usuarioDeSesion(req.sesion);
    if (!u) {
      cerrarSesion(res);
      return res.status(401).json({ error: 'Inicia sesión para continuar' });
    }
    req.usuario = u;
    if (roles.length && !roles.includes(u.rol)) return res.status(403).json({ error: 'No tienes permiso para esta sección' });
    next();
  } catch (err) {
    next(err);
  }
};

// Límite sencillo de intentos de inicio de sesión por IP (evita adivinar contraseñas)
const intentos = new Map();
const MAX_INTENTOS = 8;
const VENTANA_MS = 15 * 60 * 1000;
function limitarIntentos(req, res, next) {
  const ip = req.ip;
  const ahora = Date.now();
  const r = intentos.get(ip);
  if (r && r.hasta > ahora && r.cuenta >= MAX_INTENTOS) {
    return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
  }
  if (!r || r.hasta <= ahora) intentos.set(ip, { cuenta: 0, hasta: ahora + VENTANA_MS });
  req.registrarFallo = () => intentos.get(ip).cuenta++;
  req.limpiarIntentos = () => intentos.delete(ip);
  next();
}

module.exports = {
  cifrar,
  comparar,
  iniciarSesion,
  cerrarSesion,
  leerSesion,
  requiere,
  requiereCorreoConfirmado,
  correoConfirmado,
  limitarIntentos,
  usuarioDeSesion,
};
