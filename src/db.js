const mysql = require('mysql2/promise');

// Pool de conexiones a MySQL (se reutilizan entre peticiones)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'xicolab_db',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  // DECIMAL (latitud/longitud) como número y no como texto
  decimalNumbers: true,
  // Algunos proveedores de MySQL en la nube exigen conexión cifrada: DB_SSL=1
  ...(process.env.DB_SSL === '1' ? { ssl: { rejectUnauthorized: true } } : {}),
});

module.exports = pool;
