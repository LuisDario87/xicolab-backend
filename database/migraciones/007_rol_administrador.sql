-- ======================================================================
-- Migración 007 – El rol "desarrollador" pasa a llamarse "administrador"
-- No borra cuentas: las que eran desarrollador quedan como administrador.
-- Ejecutar una sola vez y DESPUÉS reiniciar el servidor (el código ya usa "administrador").
--   mysql -h localhost -P 3307 -u USUARIO -p xicolab_db < database/migraciones/007_rol_administrador.sql
-- ======================================================================
USE xicolab_db;

-- 1. Se permiten los dos nombres un momento
ALTER TABLE usuarios MODIFY rol ENUM('usuario', 'prestador', 'desarrollador', 'administrador') NOT NULL DEFAULT 'usuario';

-- 2. Las cuentas cambian de nombre de rol
UPDATE usuarios SET rol = 'administrador' WHERE rol = 'desarrollador';

-- 3. Se deja solo el nombre nuevo
ALTER TABLE usuarios MODIFY rol ENUM('usuario', 'prestador', 'administrador') NOT NULL DEFAULT 'usuario';
