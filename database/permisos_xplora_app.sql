-- ======================================================================
-- Permisos del usuario de MySQL que usa el servidor (DB_USER en .env).
-- Ejecutar como root (por ejemplo en MySQL Workbench), una sola vez,
-- DESPUÉS de la migración 004.
--
-- Principio: la app solo puede hacer lo que necesita.
--   - Leer todo el contenido (SELECT)
--   - Crear cuentas, iniciar sesión y guardar propuestas
--   - Agregar y eliminar lugares (administrador) y aprobar propuestas
-- Solo puede borrar lugares (y sus fotos/accesibilidad); no puede cambiar la estructura de las tablas.
-- ======================================================================

-- Si todavía no existe el usuario, créalo (cambia la contraseña) y descomenta:
-- CREATE USER 'xplora_app'@'localhost' IDENTIFIED BY 'PON_UNA_CONTRASEÑA';

GRANT SELECT ON xicolab_db.* TO 'xplora_app'@'localhost';

GRANT INSERT, UPDATE ON xicolab_db.usuarios   TO 'xplora_app'@'localhost';
GRANT INSERT, UPDATE ON xicolab_db.propuestas TO 'xplora_app'@'localhost';
GRANT INSERT ON xicolab_db.atractivos              TO 'xplora_app'@'localhost';
GRANT INSERT ON xicolab_db.atractivo_accesibilidad TO 'xplora_app'@'localhost';
GRANT INSERT ON xicolab_db.imagenes_atractivo      TO 'xplora_app'@'localhost';  -- fotos subidas desde el panel

-- Eliminar lugares desde el panel de administrador (con sus fotos y su accesibilidad)
GRANT DELETE ON xicolab_db.atractivos              TO 'xplora_app'@'localhost';
GRANT DELETE ON xicolab_db.imagenes_atractivo      TO 'xplora_app'@'localhost';
GRANT DELETE ON xicolab_db.atractivo_accesibilidad TO 'xplora_app'@'localhost';

-- Opiniones: el usuario publica, edita y borra la suya; el administrador oculta/muestra (migración 005)
GRANT INSERT, UPDATE, DELETE ON xicolab_db.opiniones TO 'xplora_app'@'localhost';

-- Estados y categorías (con sus secciones): crear, editar y eliminar desde el panel de administrador
GRANT INSERT, UPDATE, DELETE ON xicolab_db.estados       TO 'xplora_app'@'localhost';
GRANT INSERT, UPDATE, DELETE ON xicolab_db.categorias    TO 'xplora_app'@'localhost';
GRANT INSERT, UPDATE, DELETE ON xicolab_db.subcategorias TO 'xplora_app'@'localhost';
-- Pueblos (destinos) de cada estado: crear, editar y eliminar
GRANT INSERT, UPDATE, DELETE ON xicolab_db.destinos      TO 'xplora_app'@'localhost';
-- Al quitar una sección o categoría vacía se borran también sus textos y galerías por destino
GRANT DELETE ON xicolab_db.destino_categoria     TO 'xplora_app'@'localhost';
GRANT DELETE ON xicolab_db.destino_subcategoria  TO 'xplora_app'@'localhost';
GRANT DELETE ON xicolab_db.imagenes_subcategoria TO 'xplora_app'@'localhost';

-- "Olvidé mi contraseña" y borrar cuenta (migración 008)
GRANT INSERT, UPDATE, DELETE ON xicolab_db.restablecimientos TO 'xplora_app'@'localhost';
GRANT DELETE ON xicolab_db.usuarios   TO 'xplora_app'@'localhost';
GRANT DELETE ON xicolab_db.propuestas TO 'xplora_app'@'localhost';

-- Fotos guardadas en la base, solo en el hosting (migración 010)
GRANT INSERT, DELETE ON xicolab_db.fotos TO 'xplora_app'@'localhost';

FLUSH PRIVILEGES;

-- Para revisar:  SHOW GRANTS FOR 'xplora_app'@'localhost';
