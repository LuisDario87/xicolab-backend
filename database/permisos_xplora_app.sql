-- ======================================================================
-- Permisos del usuario de MySQL que usa el servidor (DB_USER en .env).
-- Ejecutar como root (por ejemplo en MySQL Workbench), una sola vez,
-- DESPUÉS de la migración 004.
--
-- Principio: la app solo puede hacer lo que necesita.
--   - Leer todo el contenido (SELECT)
--   - Crear cuentas, iniciar sesión y guardar propuestas
--   - Agregar lugares (desarrollador) y aprobar propuestas
-- No puede borrar nada ni cambiar la estructura de las tablas.
-- ======================================================================

-- Si todavía no existe el usuario, créalo (cambia la contraseña) y descomenta:
-- CREATE USER 'xplora_app'@'localhost' IDENTIFIED BY 'PON_UNA_CONTRASEÑA';

GRANT SELECT ON xicolab_db.* TO 'xplora_app'@'localhost';

GRANT INSERT, UPDATE ON xicolab_db.usuarios   TO 'xplora_app'@'localhost';
GRANT INSERT, UPDATE ON xicolab_db.propuestas TO 'xplora_app'@'localhost';
GRANT INSERT ON xicolab_db.atractivos              TO 'xplora_app'@'localhost';
GRANT INSERT ON xicolab_db.atractivo_accesibilidad TO 'xplora_app'@'localhost';
GRANT INSERT ON xicolab_db.imagenes_atractivo      TO 'xplora_app'@'localhost';  -- fotos subidas desde el panel

FLUSH PRIVILEGES;

-- Para revisar:  SHOW GRANTS FOR 'xplora_app'@'localhost';
