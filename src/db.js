const mysql = require('mysql2/promise');

// Quita espacios o saltos de línea que se cuelan al copiar y pegar en el panel del hosting
const env = (nombre) => (process.env[nombre] || '').trim() || undefined;

// Pool de conexiones a MySQL (se reutilizan entre peticiones)
const pool = mysql.createPool({
  host: env('DB_HOST') || 'localhost',
  port: Number(env('DB_PORT')) || 3306,
  user: env('DB_USER'),
  password: env('DB_PASSWORD'),
  database: env('DB_NAME') || 'xicolab_db',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  // DECIMAL (latitud/longitud) como número y no como texto
  decimalNumbers: true,
  // Algunos proveedores de MySQL en la nube exigen conexión cifrada: DB_SSL=1
  ...(process.env.DB_SSL === '1' ? { ssl: { rejectUnauthorized: true } } : {}),
});

module.exports = pool;
