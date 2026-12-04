-- ======================================================================
-- Migración 010: fotos subidas guardadas en la base de datos
-- Solo se usa en un hosting sin disco permanente (Render gratis), con FOTOS_EN_BD=1.
-- En la laptop las fotos siguen en public/img/subidas y uploads/propuestas.
--   privada = 1: foto de una propuesta pendiente (solo la ven administradores y su prestador)
-- Para pasar las fotos que ya existen: node scripts/fotos_a_bd.js
-- ======================================================================
USE xicolab_db;

CREATE TABLE IF NOT EXISTS fotos (
    archivo         VARCHAR(80) NOT NULL,
    privada         BOOLEAN NOT NULL DEFAULT FALSE,
    datos           MEDIUMBLOB NOT NULL,
    fecha_creacion  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (archivo, privada)
) ENGINE=InnoDB;

-- Permisos de la app (ejecutar como root)
GRANT INSERT, DELETE ON xicolab_db.fotos TO 'xplora_app'@'localhost';
