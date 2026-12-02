-- ======================================================================
-- Migración 004 – Etapa 3: usuarios con roles y propuestas de prestadores
-- No borra nada. Ejecutar una sola vez.
--   mysql -h localhost -P 3307 -u USUARIO -p xicolab_db < database/migraciones/004_usuarios_y_propuestas.sql
-- ======================================================================
USE xicolab_db;

-- Cuentas de la PWA. La contraseña se guarda cifrada (bcrypt), nunca en texto.
--   usuario       -> turista: inicia sesión
--   prestador     -> negocio turístico: propone su negocio para aparecer en la app
--   desarrollador -> equipo XplorA: agrega lugares y revisa propuestas
CREATE TABLE usuarios (
    id_usuario      INT AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(100) NOT NULL,
    email           VARCHAR(150) NOT NULL UNIQUE,
    password_hash   VARCHAR(100) NOT NULL,
    rol             ENUM('usuario', 'prestador', 'desarrollador') NOT NULL DEFAULT 'usuario',
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso   TIMESTAMP NULL
) ENGINE=InnoDB;

-- Quién agregó cada atractivo (NULL = cargado por los scripts iniciales)
ALTER TABLE atractivos
  ADD COLUMN creado_por INT NULL AFTER activo,
  ADD CONSTRAINT fk_atractivo_creador FOREIGN KEY (creado_por) REFERENCES usuarios(id_usuario) ON DELETE SET NULL;

-- Propuestas que envían los prestadores; un desarrollador las aprueba (se crea el atractivo) o rechaza
CREATE TABLE propuestas (
    id_propuesta     INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario       INT NOT NULL,
    id_destino       INT NOT NULL,
    id_subcategoria  INT NOT NULL,
    nombre           VARCHAR(150) NOT NULL,
    descripcion      TEXT NOT NULL,
    ubicacion        VARCHAR(255),
    horarios         VARCHAR(255),
    telefono         VARCHAR(20),
    accesibilidad    VARCHAR(200),          -- claves separadas por coma (ej. "rampa,senas")
    estado           ENUM('pendiente', 'aprobada', 'rechazada') NOT NULL DEFAULT 'pendiente',
    comentario       VARCHAR(255),          -- nota del desarrollador al revisar
    id_atractivo     INT NULL,              -- atractivo creado al aprobarla
    revisado_por     INT NULL,
    fecha_creacion   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_revision   TIMESTAMP NULL,
    FOREIGN KEY (id_usuario)      REFERENCES usuarios(id_usuario)           ON DELETE CASCADE,
    FOREIGN KEY (id_destino)      REFERENCES destinos(id_destino)           ON DELETE RESTRICT,
    FOREIGN KEY (id_subcategoria) REFERENCES subcategorias(id_subcategoria) ON DELETE RESTRICT,
    FOREIGN KEY (id_atractivo)    REFERENCES atractivos(id_atractivo)       ON DELETE SET NULL,
    FOREIGN KEY (revisado_por)    REFERENCES usuarios(id_usuario)           ON DELETE SET NULL
) ENGINE=InnoDB;
