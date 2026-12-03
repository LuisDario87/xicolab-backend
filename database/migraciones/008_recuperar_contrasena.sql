-- ======================================================================
-- Migración 008 – "Olvidé mi contraseña" y borrar cuenta
-- No borra nada. Ejecutar una sola vez.
--   mysql -h localhost -P 3307 -u USUARIO -p xicolab_db < database/migraciones/008_recuperar_contrasena.sql
-- ======================================================================
USE xicolab_db;

-- Al cambiar la contraseña se cierran las sesiones abiertas en otros dispositivos:
-- solo valen las sesiones iniciadas después de esta fecha.
ALTER TABLE usuarios ADD COLUMN sesion_valida_desde TIMESTAMP NULL AFTER ultimo_acceso;

-- Enlaces de "olvidé mi contraseña". Se guarda solo la huella (SHA-256) del enlace, nunca el enlace:
-- aunque alguien viera esta tabla, no podría usarlos. Duran 30 minutos y sirven una sola vez.
CREATE TABLE restablecimientos (
    id_restablecimiento  INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario           INT NOT NULL,
    token_hash           CHAR(64) NOT NULL UNIQUE,
    expira               DATETIME NOT NULL,
    usado                BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;
