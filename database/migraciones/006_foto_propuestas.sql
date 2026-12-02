-- ======================================================================
-- Migración 006 – Foto en las propuestas de los prestadores
-- La foto se guarda en una carpeta privada (uploads/propuestas/) hasta que
-- un desarrollador aprueba la propuesta; aquí solo se guarda su nombre de archivo.
-- No borra nada. Ejecutar una sola vez.
--   mysql -h localhost -P 3307 -u USUARIO -p xicolab_db < database/migraciones/006_foto_propuestas.sql
-- ======================================================================
USE xicolab_db;

ALTER TABLE propuestas
  ADD COLUMN imagen_archivo VARCHAR(100) NULL AFTER accesibilidad,   -- archivo en uploads/propuestas/ (privado)
  ADD COLUMN imagen_nombre  VARCHAR(255) NULL AFTER imagen_archivo;  -- descripción de la foto (texto alternativo)
