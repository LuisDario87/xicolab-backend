/**
 * Crea (o convierte) una cuenta de ADMINISTRADOR.
 * Las cuentas de administrador no se pueden crear desde la app, solo con este comando:
 *
 *   npm run crear-administrador
 *
 * Pide nombre, correo y contraseña (la contraseña no se muestra al escribirla).
 * Si el correo ya existe, le cambia el rol a administrador (y opcionalmente la contraseña).
 * Usa la conexión de .env, así que ese usuario de MySQL necesita permiso INSERT/UPDATE en `usuarios`.
 */
require('dotenv').config();
const readline = require('readline');
const pool = require('../src/db');
const { cifrar } = require('../src/auth');

function preguntar(texto, oculto = false) {
  return new Promise((resolver) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (oculto) {
      rl._writeToOutput = (s) => {
        if (s.includes(texto)) rl.output.write(s);
        else rl.output.write('*');
      };
    }
    rl.question(texto, (r) => {
      rl.close();
      if (oculto) process.stdout.write('\n');
      resolver(r.trim());
    });
  });
}

(async () => {
  try {
    console.log('== Crear cuenta de administrador de XplorA ==');
    const nombre = await preguntar('Nombre: ');
    const email = (await preguntar('Correo: ')).toLowerCase();
    if (!nombre || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Nombre o correo inválido.');

    const [[existe]] = await pool.query('SELECT id_usuario, rol FROM usuarios WHERE email = ?', [email]);
    const password = await preguntar(existe ? 'Nueva contraseña (Enter para no cambiarla): ' : 'Contraseña (mínimo 8): ', true);
    if ((!existe || password) && (password.length < 8 || password.length > 72)) throw new Error('La contraseña debe tener entre 8 y 72 caracteres.');
    if (!existe || password) {
      const confirmar = await preguntar('Repite la contraseña: ', true);
      if (confirmar !== password) throw new Error('Las contraseñas no coinciden.');
    }

    if (existe) {
      if (password) {
        await pool.query("UPDATE usuarios SET rol = 'administrador', nombre = ?, password_hash = ?, activo = TRUE, email_verificado = TRUE WHERE id_usuario = ?", [nombre, await cifrar(password), existe.id_usuario]);
      } else {
        await pool.query("UPDATE usuarios SET rol = 'administrador', nombre = ?, activo = TRUE, email_verificado = TRUE WHERE id_usuario = ?", [nombre, existe.id_usuario]);
      }
      console.log(`Listo: ${email} ahora es administrador (antes era ${existe.rol}).`);
    } else {
      await pool.query("INSERT INTO usuarios (nombre, email, password_hash, rol, email_verificado) VALUES (?, ?, ?, 'administrador', TRUE)", [nombre, email, await cifrar(password)]);
      console.log(`Listo: cuenta de administrador creada para ${email}.`);
    }
  } catch (err) {
    console.error('No se pudo crear la cuenta:', err.code === 'ER_TABLEACCESS_DENIED_ERROR'
      ? 'el usuario de MySQL de .env no tiene permiso para escribir en la tabla usuarios.'
      : err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
