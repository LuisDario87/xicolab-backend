-- ======================================================================
-- Migración 005 – Calificaciones y comentarios de los usuarios
-- No borra nada. Ejecutar una sola vez.
--   mysql -h localhost -P 3307 -u USUARIO -p xicolab_db < database/migraciones/005_opiniones.sql
-- ======================================================================
USE xicolab_db;

-- Una opinión por persona por lugar (si quiere cambiarla, la edita).
-- El desarrollador puede ocultar opiniones ofensivas o falsas (visible = FALSE).
CREATE TABLE opiniones (
    id_opinion           INT AUTO_INCREMENT PRIMARY KEY,
    id_atractivo         INT NOT NULL,
    id_usuario           INT NOT NULL,
    calificacion         TINYINT UNSIGNED NOT NULL,
    comentario           VARCHAR(1000),
    visible              BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_opinion_usuario (id_atractivo, id_usuario),
    CONSTRAINT chk_opinion_calificacion CHECK (calificacion BETWEEN 1 AND 5),
    FOREIGN KEY (id_atractivo) REFERENCES atractivos(id_atractivo) ON DELETE CASCADE,
    FOREIGN KEY (id_usuario)   REFERENCES usuarios(id_usuario)     ON DELETE CASCADE
) ENGINE=InnoDB;
