/**
 * Cuentas y sesión
 *   POST /api/v1/auth/registro   { nombre, email, password, prestador? }  -> crea cuenta (usuario o prestador) e inicia sesión
 *   POST /api/v1/auth/login      { email, password }
 *   POST /api/v1/auth/logout
 *   GET  /api/v1/auth/yo         -> usuario de la sesión actual (o null)
 * Las cuentas de desarrollador NO se crean desde aquí: se crean con `npm run crear-desarrollador`.
 */
const express = require('express');
const pool = require('../db');
const { cifrar, comparar, iniciarSesion, cerrarSesion, limitarIntentos } = require('../auth');
const v = require('../validar');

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
    const [[u]] = await pool.query('SELECT id_usuario, nombre, email, rol, activo FROM usuarios WHERE id_usuario = ?', [req.sesion.id]);
    if (!u || !u.activo) {
      cerrarSesion(res);
      return res.json(null);
    }
    res.json(publico(u));
  })
);

module.exports = router;
