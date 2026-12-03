-- ======================================================================
-- Migración 009: confirmar el correo al crear una cuenta
--   - usuarios.email_verificado: la cuenta confirmó su correo con el enlace
--   - restablecimientos.tipo: la misma tabla guarda los enlaces de
--     "olvidé mi contraseña" (contrasena) y los de "confirma tu correo" (correo)
-- Las cuentas que ya existen se marcan como confirmadas.
-- No necesita permisos nuevos (la app ya puede INSERT/UPDATE en usuarios y restablecimientos).
-- ======================================================================
USE xicolab_db;

ALTER TABLE usuarios
    ADD COLUMN email_verificado BOOLEAN NOT NULL DEFAULT FALSE AFTER email;

UPDATE usuarios SET email_verificado = TRUE;

ALTER TABLE restablecimientos
    ADD COLUMN tipo ENUM('contrasena', 'correo') NOT NULL DEFAULT 'contrasena' AFTER id_usuario;
