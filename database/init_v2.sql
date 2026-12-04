-- ======================================================================
-- XplorA – Base de datos (versión 2)
-- GENERADO AUTOMÁTICAMENTE por database/generar_init.js a partir de la PWA.
-- No lo edites a mano: cambia el contenido en la app y vuelve a generarlo.
--
-- ¡OJO! Este script BORRA y vuelve a crear las tablas de xicolab_db.
-- Haz un respaldo antes de ejecutarlo.
-- ======================================================================

CREATE DATABASE IF NOT EXISTS xicolab_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE xicolab_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS fotos;
DROP TABLE IF EXISTS restablecimientos;
DROP TABLE IF EXISTS opiniones;
DROP TABLE IF EXISTS propuestas;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS destino_subcategoria;
DROP TABLE IF EXISTS destino_categoria;
DROP TABLE IF EXISTS imagenes_subcategoria;
DROP TABLE IF EXISTS atractivo_accesibilidad;
DROP TABLE IF EXISTS imagenes_atractivo;
DROP TABLE IF EXISTS tipos_accesibilidad;
DROP TABLE IF EXISTS atractivos;
DROP TABLE IF EXISTS subcategorias;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS destinos;
DROP TABLE IF EXISTS estados;
DROP TABLE IF EXISTS accesibilidades; -- tabla de la versión 1, reemplazada por atractivo_accesibilidad
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------- ESTRUCTURA

-- Las 32 entidades federativas (pantalla "Estados")
CREATE TABLE estados (
    id_estado     INT AUTO_INCREMENT PRIMARY KEY,
    nombre        VARCHAR(60)  NOT NULL UNIQUE,
    slug          VARCHAR(60)  NOT NULL UNIQUE,
    imagen        VARCHAR(255),                       -- foto de la tarjeta
    resumen       VARCHAR(400),                       -- texto corto de la portada
    descripcion   TEXT,                               -- "Acerca de" (párrafos separados por línea en blanco)
    imagen_portada VARCHAR(255),                      -- foto grande de su página
    latitud       DECIMAL(10, 8),                     -- centro del mapa
    longitud      DECIMAL(11, 8),
    tiene_portal  BOOLEAN NOT NULL DEFAULT FALSE      -- TRUE si ya tiene página en la PWA
) ENGINE=InnoDB;

-- Pueblos Mágicos / destinos dentro de un estado
CREATE TABLE destinos (
    id_destino       INT AUTO_INCREMENT PRIMARY KEY,
    id_estado        INT NOT NULL,
    nombre           VARCHAR(100) NOT NULL,
    nombre_corto     VARCHAR(60),                     -- título de la portada (ej. "Xicotepec")
    slug             VARCHAR(100) NOT NULL UNIQUE,
    resumen          VARCHAR(400),                    -- texto corto de la portada
    descripcion      TEXT,                            -- "Acerca de" (párrafos separados por línea en blanco)
    imagen           VARCHAR(255),                    -- foto de la tarjeta
    imagen_portada   VARCHAR(255),                    -- foto grande de su página
    latitud          DECIMAL(10, 8),
    longitud         DECIMAL(11, 8),
    pueblo_magico    BOOLEAN NOT NULL DEFAULT TRUE,
    tiene_portal     BOOLEAN NOT NULL DEFAULT FALSE,
    destacado        BOOLEAN NOT NULL DEFAULT FALSE,  -- aparece en "Destinos sugeridos" del inicio
    FOREIGN KEY (id_estado) REFERENCES estados(id_estado) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Las 5 categorías de un destino (Gastronomía, Cultura e Historia, ...)
CREATE TABLE categorias (
    id_categoria  INT AUTO_INCREMENT PRIMARY KEY,
    nombre        VARCHAR(60)  NOT NULL UNIQUE,
    slug          VARCHAR(60)  NOT NULL UNIQUE,
    -- Cómo dibuja la PWA sus atractivos: tarjeta (negocios), lugar (naturaleza), ficha (dos columnas)
    plantilla     ENUM('tarjeta', 'lugar', 'ficha') NOT NULL DEFAULT 'tarjeta',
    orden         TINYINT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- Las pestañas de cada categoría (Restaurantes, Cascadas y Pozas, Hospedaje, ...)
CREATE TABLE subcategorias (
    id_subcategoria  INT AUTO_INCREMENT PRIMARY KEY,
    id_categoria     INT NOT NULL,
    nombre           VARCHAR(80)  NOT NULL,
    slug             VARCHAR(80)  NOT NULL,
    icono            VARCHAR(255),
    orden            TINYINT NOT NULL DEFAULT 0,
    UNIQUE (id_categoria, slug),
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Fotos de cada categoría en un destino (tarjeta en la página del destino y portada de la categoría)
CREATE TABLE destino_categoria (
    id_destino      INT NOT NULL,
    id_categoria    INT NOT NULL,
    imagen          VARCHAR(255),
    imagen_portada  VARCHAR(255),
    PRIMARY KEY (id_destino, id_categoria),
    FOREIGN KEY (id_destino)   REFERENCES destinos(id_destino)     ON DELETE CASCADE,
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Título e introducción de cada pestaña en un destino
CREATE TABLE destino_subcategoria (
    id_destino       INT NOT NULL,
    id_subcategoria  INT NOT NULL,
    titulo_seccion   VARCHAR(120),
    introduccion     TEXT,
    PRIMARY KEY (id_destino, id_subcategoria),
    FOREIGN KEY (id_destino)      REFERENCES destinos(id_destino)           ON DELETE CASCADE,
    FOREIGN KEY (id_subcategoria) REFERENCES subcategorias(id_subcategoria) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Cuentas de la PWA. La contraseña se guarda cifrada (bcrypt), nunca en texto.
--   usuario       -> turista: inicia sesión
--   prestador     -> negocio turístico: propone su negocio para aparecer en la app
--   administrador -> equipo XplorA: agrega lugares y revisa propuestas
CREATE TABLE usuarios (
    id_usuario      INT AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(100) NOT NULL,
    email           VARCHAR(150) NOT NULL UNIQUE,
    email_verificado BOOLEAN NOT NULL DEFAULT FALSE,  -- confirmó su correo con el enlace
    password_hash   VARCHAR(100) NOT NULL,
    rol             ENUM('usuario', 'prestador', 'administrador') NOT NULL DEFAULT 'usuario',
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso   TIMESTAMP NULL,
    sesion_valida_desde TIMESTAMP NULL     -- al cambiar la contraseña se cierran las sesiones anteriores
) ENGINE=InnoDB;

-- Enlaces de "olvidé mi contraseña" y de "confirma tu correo" (solo su huella SHA-256; sirven una vez)
CREATE TABLE restablecimientos (
    id_restablecimiento  INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario           INT NOT NULL,
    tipo                 ENUM('contrasena', 'correo') NOT NULL DEFAULT 'contrasena',
    token_hash           CHAR(64) NOT NULL UNIQUE,
    expira               DATETIME NOT NULL,
    usado                BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Fotos subidas guardadas en la base (solo en el hosting, con FOTOS_EN_BD=1)
CREATE TABLE fotos (
    archivo         VARCHAR(80) NOT NULL,
    privada         BOOLEAN NOT NULL DEFAULT FALSE,
    datos           MEDIUMBLOB NOT NULL,
    fecha_creacion  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (archivo, privada)
) ENGINE=InnoDB;

-- Lugares, negocios y festividades que se muestran en cada subcategoría
CREATE TABLE atractivos (
    id_atractivo        INT AUTO_INCREMENT PRIMARY KEY,
    id_destino          INT NOT NULL,
    id_subcategoria     INT NOT NULL,
    nombre              VARCHAR(150) NOT NULL,
    encabezado          VARCHAR(200),     -- subtítulo opcional que se muestra antes de este atractivo
    descripcion         TEXT NOT NULL,
    ubicacion           VARCHAR(255),
    latitud             DECIMAL(10, 8),
    longitud            DECIMAL(11, 8),
    horarios            VARCHAR(255),
    telefono            VARCHAR(20),
    calificacion        TINYINT UNSIGNED NULL,   -- estrellas (0 a 5)
    fecha_evento        VARCHAR(150),     -- festividades
    tipo_camino         TEXT,             -- naturaleza
    recomendaciones     TEXT,             -- naturaleza
    actividades         TEXT,             -- festividades / cultura
    orden               SMALLINT NOT NULL DEFAULT 0,
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    creado_por          INT NULL,         -- quién lo agregó (NULL = scripts iniciales)
    fecha_creacion      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE (id_destino, id_subcategoria, nombre),
    CONSTRAINT chk_calificacion CHECK (calificacion BETWEEN 0 AND 5),
    CONSTRAINT fk_atractivo_creador FOREIGN KEY (creado_por) REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
    FOREIGN KEY (id_destino)      REFERENCES destinos(id_destino)           ON DELETE RESTRICT,
    FOREIGN KEY (id_subcategoria) REFERENCES subcategorias(id_subcategoria) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Propuestas que envían los prestadores; un administrador las aprueba (se crea el atractivo) o rechaza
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
    imagen_archivo   VARCHAR(100) NULL,     -- archivo en uploads/propuestas/ (privado)
    imagen_nombre    VARCHAR(255) NULL,     -- descripción de la foto (texto alternativo)
    estado          ENUM('pendiente', 'aprobada', 'rechazada') NOT NULL DEFAULT 'pendiente',
    comentario       VARCHAR(255),          -- nota del administrador al revisar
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

-- Calificaciones y comentarios de los usuarios. Una opinión por persona por lugar.
-- El administrador puede ocultar opiniones ofensivas o falsas (visible = FALSE).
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

-- Fotos de cada atractivo (1 o más)
CREATE TABLE imagenes_atractivo (
    id_imagen          INT AUTO_INCREMENT PRIMARY KEY,
    id_atractivo       INT NOT NULL,
    url                VARCHAR(255) NOT NULL,
    texto_alternativo  VARCHAR(255),
    orden              TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY (id_atractivo) REFERENCES atractivos(id_atractivo) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Fotos decorativas de una subcategoría en un destino (galería bajo la introducción)
CREATE TABLE imagenes_subcategoria (
    id_imagen        INT AUTO_INCREMENT PRIMARY KEY,
    id_destino       INT NOT NULL,
    id_subcategoria  INT NOT NULL,
    url              VARCHAR(255) NOT NULL,
    orden            TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY (id_destino)      REFERENCES destinos(id_destino)           ON DELETE CASCADE,
    FOREIGN KEY (id_subcategoria) REFERENCES subcategorias(id_subcategoria) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Catálogo de tipos de accesibilidad (los íconos de la PWA)
CREATE TABLE tipos_accesibilidad (
    id_tipo   INT AUTO_INCREMENT PRIMARY KEY,
    clave     VARCHAR(40)  NOT NULL UNIQUE,
    nombre    VARCHAR(100) NOT NULL,
    icono     VARCHAR(255)
) ENGINE=InnoDB;

-- Qué accesibilidad tiene cada atractivo (relación muchos a muchos)
CREATE TABLE atractivo_accesibilidad (
    id_atractivo  INT NOT NULL,
    id_tipo       INT NOT NULL,
    PRIMARY KEY (id_atractivo, id_tipo),
    FOREIGN KEY (id_atractivo) REFERENCES atractivos(id_atractivo)       ON DELETE CASCADE,
    FOREIGN KEY (id_tipo)      REFERENCES tipos_accesibilidad(id_tipo)   ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------- DATOS
-- Las relaciones se buscan por slug (no por id escrito a mano).

INSERT INTO estados (nombre, slug, imagen, resumen, descripcion, imagen_portada, latitud, longitud, tiene_portal) VALUES
('Aguascalientes', 'aguascalientes', '/images/estados/aguascalientes.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Baja California', 'baja-california', '/images/estados/baja-california.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Baja California Sur', 'baja-california-sur', '/images/estados/baja-california-sur.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Campeche', 'campeche', '/images/estados/campeche.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Chiapas', 'chiapas', '/images/estados/chiapas.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Chihuahua', 'chihuahua', '/images/estados/chihuahua.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Ciudad de México', 'cdmx', '/images/estados/cdmx.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Coahuila', 'coahuila', '/images/estados/coahuila.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Colima', 'colima', '/images/estados/colima.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Durango', 'durango', '/images/estados/durango.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Estado de México', 'estado-mexico', '/images/estados/estado-mexico.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Guanajuato', 'guanajuato', '/images/estados/guanajuato.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Guerrero', 'guerrero', '/images/estados/guerrero.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Hidalgo', 'hidalgo', '/images/estados/hidalgo.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Jalisco', 'jalisco', '/images/estados/jalisco.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Michoacán', 'michoacan', '/images/estados/michoacan.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Morelos', 'morelos', '/images/estados/morelos.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Nayarit', 'nayarit', '/images/estados/nayarit.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Nuevo León', 'nuevo-leon', '/images/estados/nuevo-leon.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Oaxaca', 'oaxaca', '/images/estados/oaxaca.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Puebla', 'puebla', '/images/estados/puebla.png', 'Naturaleza, tradición y arquitectura son algunos de los elementos que caracterizan a este estado. Aventúrate a conocer su capital que es Ciudad Patrimonio, y sus doce Pueblos Mágicos.', 'Puebla, estado reconocido por su gran valor histórico, por la riqueza de una gastronomía que nos brinda los mejores moles, por la calidez de la gente, quienes siempre sonríen y que reciben a todo mundo con los brazos abiertos. Además, en cada uno de sus pueblos cuentan con una personalidad particular que espera ser descubierta por ti. La superficie del estado de Puebla forma parte de la Sierra Madre del Sur, la Sierra Madre Oriental y la Llanura Costera del Golfo. Su nombre significa simplemente “población”, según Fray Toribio de Benavente.

Colinda con los estados de Hidalgo, Veracruz, Oaxaca, Guerrero, Morelos, Tlaxcala y Estado de México. Su clima va desde el templado subhúmedo hasta el semiseco en sus diversas regiones; y tiene una temperatura media anual de 17.5 °C. Sus doce Pueblos Mágicos son Cuetzalan, Cholula, Atlixco, Chignahuapan, Zacatlán de las Manzanas, Huauchinango, Pahuatlán, Tlatlauquitepec, Huejotzingo, Tetela de Ocampo, Teziutlán y Xicotepec.', '/img/4603dbdd1939.webp', 19.04, -98.2, TRUE),
('Querétaro', 'queretaro', '/images/estados/queretaro.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Quintana Roo', 'quintana-roo', '/images/estados/quintana-roo.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('San Luis Potosí', 'san-luis-potosi', '/images/estados/san-luis-potosi.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Sinaloa', 'sinaloa', '/images/estados/sinaloa.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Sonora', 'sonora', '/images/estados/sonora.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Tabasco', 'tabasco', '/images/estados/tabasco.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Tamaulipas', 'tamaulipas', '/images/estados/tamaulipas.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Tlaxcala', 'tlaxcala', '/images/estados/tlaxcala.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Veracruz', 'veracruz', '/images/estados/veracruz.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Yucatán', 'yucatan', '/images/estados/yucatan.png', NULL, NULL, NULL, NULL, NULL, FALSE),
('Zacatecas', 'zacatecas', '/images/estados/zacatecas.png', NULL, NULL, NULL, NULL, NULL, FALSE);

INSERT INTO destinos (id_estado, nombre, nombre_corto, slug, resumen, descripcion, imagen, imagen_portada, latitud, longitud, tiene_portal, destacado) VALUES
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Atlixco', NULL, 'atlixco', NULL, NULL, '/img/c8f1352f0b24.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Chignahuapan', NULL, 'chignahuapan', NULL, NULL, '/img/a514d1e4d744.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Cholula', NULL, 'cholula', NULL, NULL, '/img/b9b84ef87c97.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Cuetzalan', NULL, 'cuetzalan', NULL, NULL, '/img/687ba94ec959.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Huauchinango', NULL, 'huauchinango', NULL, NULL, '/img/d8f116ab8318.webp', NULL, NULL, NULL, FALSE, TRUE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Huejotzingo', NULL, 'huejotzingo', NULL, NULL, '/img/1ec8b16f2c9c.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Pahuatlán', NULL, 'pahuatlan', NULL, NULL, '/img/6d4c89fe972a.webp', NULL, NULL, NULL, FALSE, TRUE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Teziutlán', NULL, 'teziutlan', NULL, NULL, '/img/220504199c7b.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Tetela de Ocampo', NULL, 'tetela-de-ocampo', NULL, NULL, '/img/04bd253a8a5b.webp', NULL, NULL, NULL, FALSE, TRUE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Tlatlauquitepec', NULL, 'tlatlauquitepec', NULL, NULL, '/img/8663f7f66253.webp', NULL, NULL, NULL, FALSE, FALSE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Xicotepec de Juárez', 'Xicotepec', 'xicotepec', 'Xicotepec destaca por sus montañas y su tradición cafetalera, siendo uno de los principales productores de café de Puebla. Su plaza principal ofrece cafeterías donde disfrutar de esta bebida tradicional.', 'Enclavado entre las montañas de la Sierra Norte de Puebla, Xicotepec de Juárez es un destino que cautiva por su riqueza natural, sus tradiciones y la calidez de su gente. Reconocido como Pueblo Mágico, este rincón poblano combina paisajes montañosos, exuberante vegetación, historia y una identidad cultural que se descubre en cada uno de sus rincones. Sus calles, rodeadas de vegetación y arquitectura tradicional, invitan a recorrer un lugar donde las costumbres siguen vivas. Su tradición cafetalera es parte fundamental de su identidad, ofreciendo aromas y sabores que reflejan la esencia de la región. Entre sus atractivos destacan la monumental Virgen de Guadalupe, el Centro Ceremonial Xochipila, sus miradores y sus impresionantes paisajes naturales.

Xicotepec es un lugar para conectar con la naturaleza, conocer las raíces de la Sierra Norte y disfrutar de la hospitalidad de una comunidad que recibe a sus visitantes con los brazos abiertos. Un destino lleno de historia, cultura y experiencias que esperan ser descubiertas.', '/img/6858953d3348.webp', '/img/f71e9d028be8.webp', 20.27650000, -97.96110000, TRUE, TRUE),
((SELECT id_estado FROM estados WHERE slug = 'puebla'), 'Zacatlán', NULL, 'zacatlan', NULL, NULL, '/img/1c4ad0f1350a.webp', NULL, NULL, NULL, FALSE, FALSE);

INSERT INTO categorias (nombre, slug, plantilla, orden) VALUES
('Gastronomía', 'gastronomia', 'tarjeta', 1),
('Cultura e Historia', 'cultura-e-historia', 'ficha', 2),
('Naturaleza', 'naturaleza', 'lugar', 3),
('Festividades y Tradiciones', 'festividades-y-tradiciones', 'ficha', 4),
('Servicios Turísticos', 'servicios-turisticos', 'tarjeta', 5);

INSERT INTO subcategorias (id_categoria, nombre, slug, icono, orden) VALUES
((SELECT id_categoria FROM categorias WHERE slug = 'gastronomia'), 'Restaurantes', 'restaurantes', '/img/iconos/gastronomia-restaurantes.png', 1),
((SELECT id_categoria FROM categorias WHERE slug = 'gastronomia'), 'Cafeterías', 'cafeterias', '/img/iconos/gastronomia-cafeterias.png', 2),
((SELECT id_categoria FROM categorias WHERE slug = 'gastronomia'), 'Vinos y Licores', 'vinos-y-licores', '/img/iconos/gastronomia-vinos-y-licores.png', 3),
((SELECT id_categoria FROM categorias WHERE slug = 'gastronomia'), 'Dulces Típicos', 'dulces-tipicos', '/img/iconos/gastronomia-dulces-tipicos.png', 4),
((SELECT id_categoria FROM categorias WHERE slug = 'gastronomia'), 'Mercado y Tianguis', 'mercado-y-tianguis', '/img/iconos/gastronomia-mercado-y-tianguis.png', 5),
((SELECT id_categoria FROM categorias WHERE slug = 'cultura-e-historia'), 'Arquitectura', 'arquitectura', '/img/iconos/cultura-e-historia-arquitectura.svg', 1),
((SELECT id_categoria FROM categorias WHERE slug = 'cultura-e-historia'), 'Patrimonio y Monumentos', 'patrimonio-y-monumentos', '/img/iconos/cultura-e-historia-patrimonio-y-monumentos.svg', 2),
((SELECT id_categoria FROM categorias WHERE slug = 'cultura-e-historia'), 'Museos y Centros Culturales', 'museos-y-centros-culturales', '/img/iconos/cultura-e-historia-museos-y-centros-culturales.svg', 3),
((SELECT id_categoria FROM categorias WHERE slug = 'cultura-e-historia'), 'Cultura Nahua y Totonaca', 'cultura-nahua', '/img/iconos/cultura-e-historia-cultura-nahua.svg', 4),
((SELECT id_categoria FROM categorias WHERE slug = 'naturaleza'), 'Cascadas y Pozas', 'cascadas-y-pozas', '/img/iconos/naturaleza-cascadas-y-pozas.png', 1),
((SELECT id_categoria FROM categorias WHERE slug = 'naturaleza'), 'Senderos y Miradores', 'senderos-y-miradores', '/img/iconos/naturaleza-senderos-y-miradores.png', 2),
((SELECT id_categoria FROM categorias WHERE slug = 'naturaleza'), 'Ríos y Travesías', 'rios-y-travesias', '/img/iconos/naturaleza-rios-y-travesias.png', 3),
((SELECT id_categoria FROM categorias WHERE slug = 'naturaleza'), 'Agroturismo y Comunidad', 'agroturismo', '/img/iconos/naturaleza-agroturismo.png', 4),
((SELECT id_categoria FROM categorias WHERE slug = 'festividades-y-tradiciones'), 'Ferias y Eventos', 'ferias', '/img/iconos/festividades-y-tradiciones-ferias.png', 1),
((SELECT id_categoria FROM categorias WHERE slug = 'festividades-y-tradiciones'), 'Celebraciones Religiosas', 'celebraciones-religiosas', '/img/iconos/festividades-y-tradiciones-celebraciones-religiosas.png', 2),
((SELECT id_categoria FROM categorias WHERE slug = 'festividades-y-tradiciones'), 'Tradiciones Nahuas', 'rituales-nahuas', '/img/iconos/festividades-y-tradiciones-rituales-nahuas.png', 3),
((SELECT id_categoria FROM categorias WHERE slug = 'festividades-y-tradiciones'), 'Eventos Culturales', 'eventos-culturales', '/img/iconos/festividades-y-tradiciones-eventos-culturales.png', 4),
((SELECT id_categoria FROM categorias WHERE slug = 'servicios-turisticos'), 'Hospedaje', 'hospedaje', '/img/iconos/servicios-turisticos-hospedaje.png', 1),
((SELECT id_categoria FROM categorias WHERE slug = 'servicios-turisticos'), 'Transporte y Movilidad', 'transporte', '/img/iconos/servicios-turisticos-transporte.png', 2),
((SELECT id_categoria FROM categorias WHERE slug = 'servicios-turisticos'), 'Guías Turísticos', 'guias', '/img/iconos/servicios-turisticos-guias.png', 3),
((SELECT id_categoria FROM categorias WHERE slug = 'servicios-turisticos'), 'Centros de Información', 'centros-de-informacion', '/img/iconos/servicios-turisticos-centros-de-informacion.png', 4);

INSERT INTO destino_categoria (id_destino, id_categoria, imagen, imagen_portada) VALUES
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT id_categoria FROM categorias WHERE slug = 'gastronomia'), '/img/a5e8fc89c110.webp', '/img/4bd698e8860d.webp'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT id_categoria FROM categorias WHERE slug = 'cultura-e-historia'), '/img/5bd17a328014.webp', '/img/680c5c8dee5d.webp'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT id_categoria FROM categorias WHERE slug = 'naturaleza'), '/img/ad18eb14405b.webp', '/img/a04dc5234b11.webp'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT id_categoria FROM categorias WHERE slug = 'festividades-y-tradiciones'), '/img/d7e376f38457.webp', '/img/4ec62c24358b.webp'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT id_categoria FROM categorias WHERE slug = 'servicios-turisticos'), '/img/4b5fcfe16454.webp', '/img/1232b861f457.webp');

INSERT INTO destino_subcategoria (id_destino, id_subcategoria, titulo_seccion, introduccion) VALUES
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'restaurantes'), 'Restaurantes', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'cafeterias'), 'Cafeterías', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), 'Vinos y Licores', 'En Xicotepec, la abundancia de frutas silvestres y el café de alta calidad han dado origen a una emblemática producción de licores macerados y destilados artesanales:

Licor (o Vino) de Acachul: Es la bebida insignia indiscutible de Xicotepec. Se elabora a partir del acachul, una pequeña fruta o cereza silvestre que crece en las partes altas de la sierra. Su preparación consiste en exprimir la fruta y macerar su jugo en aguardiente de caña junto con azúcar. Tiene un color rojizo oscuro y un sabor marcadamente agridulce.
Licor de Café: Aprovechando que Xicotepec es uno de los productores de café más importantes de Puebla, se elabora un licor excepcional de sabor profundo. Utiliza granos selectos de especialidad macerados en alcohol de caña, dando como resultado un digestivo dulce y aromático.
Vinos y Licores de Frutas Locales: Además del acachul, los artesanos fermentan y maceran frutos de temporada de la región. Destacan los licores y vinos de jobo (una fruta tropical amarilla), capulín, maracuyá, guanábana y naranja.
La "Acachulada" o Coctelería Local: El licor tradicional ha evolucionado hacia la barra moderna. En los establecimientos de Xicotepec es sumamente popular pedir una "Acachulada" o "Acachulita", un cóctel refrescante que combina el licor de acachul con tequila, jugo de limón y refresco de toronja.'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), 'Dulces Típicos', 'La gastronomía dulce de Xicotepec destaca por el uso de frutos locales, semillas y técnicas tradicionales de preparación. Entre sus tesoros más representativos se encuentran:

Jamoncillos de Pepita y Semillas: Elaborados artesanalmente con base de pepita de calabaza, ofreciendo también variantes con ingredientes de la región como café, cacahuate, nuez y macadamia.
Macadamia Garapiñada: Un producto insignia de la zona gracias al cultivo local de esta fina nuez, que se tuesta y cubre con una capa crujiente de azúcar.
Frutas en Conserva y Cristalizadas: Manjares como el chilacayote, la calabaza, el camote y los higos, cocinados lentamente en almíbar de piloncillo.
Bolas de Tamarindo: Esferas de pulpa natural que combinan lo dulce con el toque picante y tradicional del chiltepín.
Repostería Tradicional: Las famosas galletas esponjadas (un pan tostado, hueco y crujiente muy característico) y el marquesote (pan esponjoso a base de huevo).'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'mercado-y-tianguis'), 'Mercado Municipal', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Arquitectura', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Patrimonio y Monumentos', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'museos-y-centros-culturales'), 'Museos y Centros Culturales', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'cultura-nahua'), 'Cultura Nahua y Totonaca', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), 'Cascadas y Pozas', 'Rutas que conectan con el agua como protagonista. Cascadas, arroyos y pozas naturales seleccionadas por su valor paisajístico y su facilidad de acceso. Una invitación a vivir la Sierra Norte de Xicotepec desde su elemento más refrescante, con opciones para todos los niveles y una guía clara sobre qué esperar en cada tramo.'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), 'Senderos y Miradores', 'Rutas que invitan a elevar la mirada y sumergirse en el bosque de niebla. Senderos de montaña y miradores estratégicos que revelan la inmensidad de la Sierra Norte de Puebla, diseñados para quienes buscan contemplación, fotografía y conexión con la altitud. Cada itinerario detalla el esfuerzo físico y las condiciones climáticas para una experiencia segura.'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), 'Ríos y Travesías', 'Rutas diseñadas para quienes buscan adrenalina, desafío físico y contacto directo con los ríos de la Sierra Norte. Senderos que combinan cruces de agua, cañones y terrenos exigentes, reservados para personas con muy buena condición física y experiencia en caminatas de montaña. Cada itinerario incluye advertencias claras sobre accesibilidad y seguridad.'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), 'Agroturismo y Comunidad', 'Rutas que invitan a descubrir la riqueza cultural y productiva de Xicotepec. Un recorrido por cafetales, comunidades nahuas y tradiciones locales, diseñado para quienes buscan una experiencia inmersiva, educativa y de conexión humana. Estas rutas ofrecen un ritmo pausado y accesible, promoviendo el turismo responsable y el apoyo directo a las economías locales.'),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'ferias'), 'FERIAS Y EVENTOS ANUALES', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'celebraciones-religiosas'), 'CELEBRACIONES RELIGIOSAS', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'rituales-nahuas'), 'TRADICIONES Y RITUALES NAHUAS', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'eventos-culturales'), 'EVENTOS CULTURALES Y ARTESANALES', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'hospedaje'), 'Hospedajes', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'transporte'), 'Transporte y Movilidad', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'guias'), 'Guías Turísticos', NULL),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'centros-de-informacion'), 'Centros de Información', NULL);

INSERT INTO tipos_accesibilidad (clave, nombre, icono) VALUES
('rampa', 'Acceso con rampa para silla de ruedas', '/img/rampa.webp'),
('senas', 'Atención en lengua de señas', '/img/senas.webp'),
('braille', 'Menú o señalética en braille', '/img/braille.webp'),
('estacionamiento', 'Estacionamiento accesible', '/img/estacionamiento.webp'),
('audio_descripcion', 'Audiodescripción', NULL),
('audio_nahuatl', 'Información en audio en náhuatl', NULL);

-- 72 atractivos de Xicotepec
-- [gastronomia / restaurantes] Parrilladas “Don Mundo”
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'restaurantes'), 'Parrilladas “Don Mundo”', NULL, 'Parrilladas de Carne ahumada receta dela casa. TradicIonal sabor de la cocina regional del Norte de Puebla. Productos de Parrilladas Don Mundo: Chorizo ahumado de Cerdo y pollo, Costilla de Cerdo en Salsa Don Mundo, Pollo Ahumado, y una extensa variedad de platillos de recetas inèditas. Ademas sopa de mèdula, Hongos y consomè de Mollejas.', NULL, NULL, NULL, 5, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/0828e92b6272.webp', 'Parrilladas “Don Mundo” – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa', 'estacionamiento');

-- [gastronomia / restaurantes] La Terraza
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'restaurantes'), 'La Terraza', NULL, 'Restaurante ubicado dentro del Hotel Plaza San Carlos en el corazón de Xicotepec de Juárez, Puebla. Prueba la deliciosa comida tradicional de la región y disfruta de la vista desde nuestra terraza.', NULL, NULL, NULL, 4, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/749a23c997a0.webp', 'La Terraza – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- [gastronomia / restaurantes] Colibrí “La Casa de Piedra”
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'restaurantes'), 'Colibrí “La Casa de Piedra”', NULL, 'Cocina mexicana con toques internacionales, estilo "del huerto a tu mesa" en donde el menú esta elaborado en su mayoría con productos orgánicos, buscamos enaltecer los ingredientes de temporada gracias a un trabajo en conjunto entre naturaleza, productores y soñadores que creemos que todos merecemos comer bien.', NULL, NULL, NULL, 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/65e2a9813a61.webp', 'Colibrí “La Casa de Piedra” – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'estacionamiento');

-- [gastronomia / cafeterias] Lukka Bubble Waffles & Breakfast
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'cafeterias'), 'Lukka Bubble Waffles & Breakfast', NULL, 'Lukka Bubble Waffles ofrece vistosos waffles con helado y toppings premium junto a platos abundantes como burritos gigantes, chilaquiles y molcajetes de carnes. Su barra destaca por su café de especialidad, frappés y coloridas bebidas Bobba con perlas explosivas para llevar.', NULL, NULL, NULL, 5, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/fe71a5ad8e81.webp', 'Lukka Bubble Waffles & Breakfast – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa', 'estacionamiento');

-- [gastronomia / cafeterias] La Tostadora
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'cafeterias'), 'La Tostadora', NULL, 'Ofrece desayunos y antojitos tradicionales como chilaquiles con cecina, tlacoyos, enchiladas y molotes, además de opciones modernas como baguettes, hamburguesas y burritos. Su barra complementa con café artesanal de la región, pan con nata, pan de elote y smoothies nutritivos.', NULL, NULL, NULL, 4, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/33adb8de888e.webp', 'La Tostadora – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- [gastronomia / cafeterias] Caffeteo
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'cafeterias'), 'Caffeteo', NULL, 'Ofrece un menú urbano e innovador que destaca por sus hamburguesas gourmet en pan brioche casero, paninos, hot dogs hawaianos y banderillas coreanas (con panko o Flamin'' Hot). Su barra es famosa por sus frappés temáticos (de Gansito, Ferrero o Mazapán), café regional, granizados y su icónica bebida "Acachulada".', NULL, NULL, NULL, 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/72266beabf1f.webp', 'Caffeteo – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'estacionamiento');

-- [gastronomia / vinos-y-licores] Portales y Centro Historico
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), 'Portales y Centro Historico', 'Dónde comprar productos típicos', 'Alrededor del jardín central y bajo los portales principales, diversos comercios y pequeños locales exhiben los jamoncillos de pepita de calabaza cortados en barras o figuras, así como frascos de conservas de higo o tejocote y botellas de licor de acachul.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/2af32bdeb021.webp', 'Portales y Centro Historico – foto 1', 1);

-- [gastronomia / vinos-y-licores] La Molienda
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), 'La Molienda', NULL, 'Es uno de los locales tradicionales más icónicos para adquirir botellas artesanales preparadas en la región. Destaca por ofrecer una gran variedad de opciones de regalos y licores típicos listos para llevar.', NULL, NULL, NULL, 5, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/b4bc663e40f8.webp', 'La Molienda – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- [gastronomia / vinos-y-licores] Bar “El Gallo”
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), 'Bar “El Gallo”', NULL, 'Si además de comprar botellas buscas probar las famosas "Acachuladas" o licores servidos al momento en un ambiente tradicional y casual, este lugar cuenta con una excelente barra de licores regionales y cócteles.', NULL, NULL, NULL, 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/78ee5fa41a8d.webp', 'Bar “El Gallo” – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- [gastronomia / dulces-tipicos] Portales y Centro Historico
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), 'Portales y Centro Historico', 'Dónde comprar productos típicos', 'Alrededor del jardín central y bajo los portales principales, diversos comercios y pequeños locales exhiben los jamoncillos de pepita de calabaza cortados en barras o figuras, así como frascos de conservas de higo o tejocote y botellas de licor de acachul.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/2af32bdeb021.webp', 'Portales y Centro Historico – foto 1', 1);

-- [gastronomia / dulces-tipicos] Mercado Municipal Hermilio Amador
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), 'Mercado Municipal Hermilio Amador', NULL, 'Es el corazón del comercio local. En los pasillos interiores y en los accesos exteriores vas a encontrar puestos dedicados exclusivamente a la venta de dulces regionales. Es el mejor lugar para conseguir las esferas de tamarindo con chiltepín, las calabazas y chilacayotes en piloncillo, y las tradicionales galletas esponjadas por bolsas.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/a9d4438d0bce.webp', 'Mercado Municipal Hermilio Amador – foto 1', 1);

-- [gastronomia / dulces-tipicos] Talleres de Macadamia y Cafeterías
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), 'Talleres de Macadamia y Cafeterías', NULL, 'Para la macadamia garapiñada o natural, además de los mercados, las cafeterías del centro de la ciudad y las tiendas de artesanías dedicadas al café suelen tener exhibidores con empaques listos para regalo.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/b718ec5d810a.webp', 'Talleres de Macadamia y Cafeterías – foto 1', 1);

-- [gastronomia / mercado-y-tianguis] Mercado Municipal de Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'mercado-y-tianguis'), 'Mercado Municipal de Xicotepec', NULL, 'Ubicado en el centro de este Pueblo Mágico, el Mercado Municipal Hermilo Amador es el principal punto de encuentro comercial y gastronómico de Xicotepec. En sus pasillos encontrarás productos frescos de la Sierra Norte de Puebla, café de altura, dulces tradicionales y una gran variedad de antojitos típicos como molotes, tamales y mole.', 'Plaza de la Constitución y calle Libertad, Col. Centro, C.P. 73080, Xicotepec de Juárez, Puebla.', 'Lunes a domingo, de 8:00 a. m. a 7:00 p. m. (los domingos presenta mayor actividad y afluencia).', NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/f553a0784c10.webp', 'Mercado Municipal de Xicotepec – foto 1', 1);

-- [gastronomia / mercado-y-tianguis] Tianguis de Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'mercado-y-tianguis'), 'Tianguis de Xicotepec', 'Tianguis', 'Días de instalación: Se lleva a cabo los domingos y los jueves en las calles del centro. El tianguis dominical es especialmente tradicional y concurrido.
Qué encontrar:
Gastronomía: Zacahuil (los domingos), antojitos mexicanos, tacos, huaraches, quesadillas y comida corrida.
Productos frescos: Gran variedad de frutas de temporada, verduras, legumbres, carnes e inciensos para altares.
Artesanías y textiles: Bordados tradicionales, cestería alfarería y piezas hechas por manos indígenas de la Sierra Norte de Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/a27177f97ddc.webp', 'Tianguis de Xicotepec – foto 1', 1);

-- [cultura-e-historia / arquitectura] Parroquia de San Juan Bautista
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Parroquia de San Juan Bautista', NULL, 'Templo construido en el siglo XVI por monjes agustinos y remodelado con estilo neogótico inspirado en Notre Dame, destacando por sus torres amarillas, rosetones y muros de piedra.', 'Iturbide 4, Col Centro, 73080 Xicotepec de Juárez, Pue.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/642a7dcf45c0.webp', 'Parroquia de San Juan Bautista – foto 1', 1);

-- [cultura-e-historia / arquitectura] Portales del Centro Histórico
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Portales del Centro Histórico', NULL, 'Conjunto de arquerías tradicionales que rodean la plaza principal, punto de reunión social y comercial con arquitectura típica de la Sierra Norte.', 'Col Centro, 73080 Xicotepec de Juárez, Pue.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/39b98f1d9f56.webp', 'Portales del Centro Histórico – foto 1', 1);

-- [cultura-e-historia / arquitectura] Palacio Municipal de Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Palacio Municipal de Xicotepec', NULL, 'Edificio gubernamental de corte neoclásico y tradicional frente al zócalo, en cuyo interior alberga murales que narran la historia y cultura del municipio.', 'Pl. de La Constitución, Col Centro, 73080 Xicotepec de Juárez, Pue.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/38feab77b8bf.webp', 'Palacio Municipal de Xicotepec – foto 1', 1);

-- [cultura-e-historia / arquitectura] Casonas Cafetaleras Antiguas
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Casonas Cafetaleras Antiguas', NULL, 'Residencias de finales del siglo XIX y principios del XX con techos de teja a dos aguas, balcones de herrería y patios centrales que reflejan el auge económico del café en la región.', 'Primer cuadro del Centro Histórico (calles Venustiano Carranza, Juárez e Hidalgo), Xicotepec de Juárez.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/a25ab1cdb8a4.webp', 'Casonas Cafetaleras Antiguas – foto 1', 1);

-- [cultura-e-historia / arquitectura] Capilla de Guadalupe
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Capilla de Guadalupe', NULL, 'Templo tradicional de fachada blanca con detalles en rojo, techo a dos aguas y campanario abierto de concreto, ubicado al pie del Cerro de Cojolico.', 'Faldas del Cerro de Cojolico (acceso al Mirador de la Cruz), Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 5);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/954335933f3f.webp', 'Capilla de Guadalupe – foto 1', 1);

-- [cultura-e-historia / arquitectura] Mirador de la Cruz Celestial
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'arquitectura'), 'Mirador de la Cruz Celestial', NULL, 'Obra arquitectónica moderna inaugurada en 2020 en la cima del Cerro de Cojolico, compuesta por una cruz monumental de acero y cristal de 30 metros y una plataforma panorámica de vidrio templado sobre la barranca.', 'Cima del Cerro de Cojolico, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 6);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/291293aa102c.webp', 'Mirador de la Cruz Celestial – foto 1', 1);

-- [cultura-e-historia / patrimonio-y-monumentos] Monumental Virgen de Guadalupe
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Monumental Virgen de Guadalupe', NULL, 'Escultura monumental de 23 metros de altura creada por el escultor Miguel Vargas Martínez, símbolo panorámico y espiritual visible desde distintos puntos de la ciudad.', 'Cima del Cerro del Tabacal (Camino al Mirador s/n), Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/ad2749df915c.webp', 'Monumental Virgen de Guadalupe – foto 1', 1);

-- [cultura-e-historia / patrimonio-y-monumentos] Monumento al Café y Letras Turísticas
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Monumento al Café y Letras Turísticas', NULL, 'Escultura emblemática de dos manos gigantes que sostienen granos de café acompañada de las letras monumentales de Xicotepec, representando la identidad agrícola y hospitalidad del municipio.', 'Explanada de la Plaza de la Constitución (Zócalo), Colonia Centro, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/8cbe7aaad2b4.webp', 'Monumento al Café y Letras Turísticas – foto 1', 1);

-- [cultura-e-historia / patrimonio-y-monumentos] Kiosco Central de Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Kiosco Central de Xicotepec', NULL, 'Estructura tradicional ubicada en el corazón del jardín central, punto de referencia histórico y escenario habitual de eventos cívicos, culturales y musicales.', 'Centro de la Plaza de la Constitución, Colonia Centro, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/d228d66eb3e4.webp', 'Kiosco Central de Xicotepec – foto 1', 1);

-- [cultura-e-historia / patrimonio-y-monumentos] Murales Históricos del Palacio Municipal
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Murales Históricos del Palacio Municipal', NULL, 'Obra pictórica patrimonial en el interior del edificio gubernamental que plasma las raíces prehispánicas totonacas y nahuas, la época colonial, la Revolución Mexicana y la cultura cafetalera.', 'Interior del Palacio Municipal, Plaza de la Constitución #1, Colonia Centro, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/b90b5b800bf0.webp', 'Murales Históricos del Palacio Municipal – foto 1', 1);

-- [cultura-e-historia / patrimonio-y-monumentos] Monumento al Cafetero
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Monumento al Cafetero', NULL, 'Escultura conmemorativa dedicada a los productores y jornaleros cafetaleros de la Sierra Norte de Puebla, símbolo del esfuerzo agrícola y la tradición que dio identidad y auge económico al municipio.', 'Plaza de la Constitución (a un costado de los Arcos Monumentales), Colonia Centro, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 5);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/983267b295f4.webp', 'Monumento al Cafetero – foto 1', 1);

-- [cultura-e-historia / patrimonio-y-monumentos] Arcos Monumentales de Bienvenida
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'patrimonio-y-monumentos'), 'Arcos Monumentales de Bienvenida', NULL, 'Estructura monumental de piedra volcánica con tres arcos de acceso que reciben a los visitantes con el saludo en náhuatl "Ximopanoltih" (Bienvenidos) y el emblema de Pueblo Mágico, reflejando la identidad indígena y hospitalidad del municipio.', 'Perímetro de la Plaza de la Constitución (Av. Zaragoza y Calle Hidalgo), Colonia Centro, Xicotepec de Juárez.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 6);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/96a7613c79ab.webp', 'Arcos Monumentales de Bienvenida – foto 1', 1);

-- [cultura-e-historia / museos-y-centros-culturales] Museo Casa Carranza
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'museos-y-centros-culturales'), 'Museo Casa Carranza', NULL, 'Templo construido en el siglo XVI por monjes agustinos y remodelado con estilo neogótico inspirado en Notre Dame, destacando por sus torres amarillas, rosetones y muros de piedra.', 'Calle Zaragoza s/n, Colonia Centro, Xicotepec de Juárez, Puebla (a dos cuadras del Zócalo).', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/b98de6d87ef7.webp', 'Museo Casa Carranza – foto 1', 1);

-- [cultura-e-historia / museos-y-centros-culturales] Casa de la Cultura Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'museos-y-centros-culturales'), 'Casa de la Cultura Xicotepec', NULL, 'Espacio comunitario dedicado a la enseñanza artística, exposiciones temporales de pintura y fotografía, talleres de danza y preservación del folclor local.', 'Calle Hidalgo / Zona Centro (a unas cuadras de la Plaza de la Constitución), Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/64b305eccab8.webp', 'Casa de la Cultura Xicotepec – foto 1', 1);

-- [cultura-e-historia / museos-y-centros-culturales] Museo Restaurante Trilobit
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'museos-y-centros-culturales'), 'Museo Restaurante Trilobit', NULL, 'Espacio cultural y gastronómico único en la región que exhibe una fascinante colección privada de fósiles marinos, trilobites, amonites, minerales y piezas paleontológicas milenarias en un ambiente temático y educativo.', 'C. Mina, Col la Rivera, 73080 Xicotepec de Juárez, Pue.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/65f94429773e.webp', 'Museo Restaurante Trilobit – foto 1', 1);

-- [cultura-e-historia / museos-y-centros-culturales] Centro Cultural y Artístico de Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'museos-y-centros-culturales'), 'Centro Cultural y Artístico de Xicotepec', NULL, 'Recinto dedicado a la promoción del arte, la música, la danza y las exposiciones locales, funcionando como punto de encuentro creativo para talleres, eventos culturales y preservación del talento serrano.', 'La Alegría 81, La Esperanza, Col Centro, 73080 Xicotepec de Juárez, Pue.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/9754d4dfcd18.webp', 'Centro Cultural y Artístico de Xicotepec – foto 1', 1);

-- [cultura-e-historia / cultura-nahua] Centro Ceremonial La Xochipila
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'cultura-nahua'), 'Centro Ceremonial La Xochipila', NULL, 'Roca sagrada prehispánica situada en la confluencia de dos arroyos y dedicada a Xochipilli (deidad de las flores, el canto y la danza), donde médicos tradicionales y habitantes realizan limpias, rituales y ofrendas de agradecimiento.', 'Calle Xochipila / Barrio de La Xochipila (en la hondonada junto al arroyo, a unas cuadras del Centro), Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/4d9e3937225e.webp', 'Centro Ceremonial La Xochipila – foto 1', 1);

-- [cultura-e-historia / cultura-nahua] Fiesta de San Juan y Solsticio de Verano (24 de junio)
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'cultura-nahua'), 'Fiesta de San Juan y Solsticio de Verano (24 de junio)', NULL, 'Celebración ancestral sincrética que une el culto prehispánico al agua y a la tierra con la festividad patronal, reuniendo a danzantes tradicionales, curanderos y peregrinos con velas, flores e incienso en La Xochipila.', 'Centro Ceremonial La Xochipila y Parroquia de San Juan Bautista, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/089bd293b162.webp', 'Fiesta de San Juan y Solsticio de Verano (24 de junio) – foto 1', 1);

-- [cultura-e-historia / cultura-nahua] Danza de los Voladores y Quetzales
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'cultura-nahua'), 'Danza de los Voladores y Quetzales', NULL, 'Expresiones rituales de origen prehispánico ejecutadas con indumentaria tradicional, penachos multicolores y música de flauta de carrizo y tambor para pedir fertilidad y buenas cosechas a la naturaleza.', 'Atrio de la Parroquia de San Juan Bautista y explanada de La Xochipila, Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/c11ddbd05f64.webp', 'Danza de los Voladores y Quetzales – foto 1', 1);

-- [cultura-e-historia / cultura-nahua] Medicina Tradicional y Herbolaria
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'cultura-nahua'), 'Medicina Tradicional y Herbolaria', NULL, 'Saberes ancestrales preservados por curanderos, hueseros y parteras indígenas que emplean plantas medicinales de la Sierra Norte, copal y temazcales para el equilibrio físico y espiritual.', 'Comunidades nahuas y zonas cercanas a La Xochipila / Mercado Municipal de Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/921594eb3645.webp', 'Medicina Tradicional y Herbolaria – foto 1', 1);

-- [cultura-e-historia / cultura-nahua] Arte Textil y Bordado Tradicional
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'cultura-e-historia' AND s.slug = 'cultura-nahua'), 'Arte Textil y Bordado Tradicional', NULL, 'Elaboración artesanal de blusas de manta, quexquémitl y fajas bordadas a mano con motivos florales, aves y figuras geométricas que simbolizan la cosmovisión y biodiversidad serrana.', 'Mercado Municipal, portales del Centro Histórico y comunidades indígenas de Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 5);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/43368f153f24.webp', 'Arte Textil y Bordado Tradicional – foto 1', 1);

-- [naturaleza / cascadas-y-pozas] La Poza de "Las Cucas"
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), 'La Poza de "Las Cucas"', 'Agua, naturaleza y tranquilidad a tu alcance', 'Es un destino natural de fácil acceso, ideal para familias y principiantes, donde el visitante puede disfrutar de aguas tranquilas en un ambiente fresco y rodeado de vegetación densa de la Sierra Norte.', 'Se ubica entre las comunidades de Los Limones y San Lorenzo (también referida hacia la zona de Los Arroyos), a unos 20 a 40 minutos del centro de Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, 'El descenso requiere bajar por caminos de terracería o brecha.

Se recomienda vehículo de doble tracción (4x4), especialmente en época de lluvias.

El tramo final de caminata es corto (224 m, 4 min) y de pendiente suave, con terreno natural pero transitable.', 'Es aconsejable realizar el recorrido con guía local (como el guía Lucio Sancal) debido a que el sendero implica caminata en medio de la naturaleza y terreno irregular.

Llevar calzado cerrado con tracción, agua, protector solar y repelente.

No dejar basura en el lugar.', NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/07cdfc4f1abb.webp', 'La Poza de "Las Cucas" – foto 1', 1), (@id, '/img/a04dc5234b11.webp', 'La Poza de "Las Cucas" – foto 2', 2);

-- [naturaleza / cascadas-y-pozas] Cascada de Chila
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), 'Cascada de Chila', NULL, 'Una cascada de aproximadamente 25 metros de altura rodeada de vegetación exuberante y un microclima fresco. El recorrido combina tramos de sendero boscoso con cruces de arroyos menores, culminando en un pozo natural donde es posible refrescarse. Ideal para quienes buscan un destino visualmente impactante sin una exigencia extrema.', 'Comunidad de Chila, municipio de Xicotepec de Juárez, Puebla. Acceso desde la carretera Xicotepec-Huauchinango, desviándose en el km 8 hacia la comunidad.', NULL, NULL, NULL, NULL, 'Sendero natural de tierra con tramos empedrados por raíces y rocas.

Incluye dos cruces de arroyo poco profundos (se puede pasar con botas de agua o descalzo).

El último tramo tiene una pendiente moderada hacia la cascada. Distancia: 3.5 km, Duración: 1:45 h.', 'Se recomienda ir con guía local o persona que conozca la ruta, ya que el desvío desde la carretera principal no está señalizado.

Llevar traje de baño, toalla, calzado que se pueda mojar, agua y snacks.

Evitar visitar en época de lluvias intensas por crecimiento del arroyo.', NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/ae6ed15d97b5.webp', 'Cascada de Chila – foto 1', 1), (@id, '/img/24e16f80a955.webp', 'Cascada de Chila – foto 2', 2);

-- [naturaleza / cascadas-y-pozas] Cascada El Salto
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), 'Cascada El Salto', NULL, 'Un recorrido refrescante a través de la vegetación de la Sierra Norte que culmina en una caída de agua de aproximadamente 15 metros de altura. El sonido del agua y el microclima húmedo crean una experiencia sensorial única, ideal para quienes buscan conectar con la naturaleza sin una exigencia extrema.', 'Comunidad de Chila, municipio de Xicotepec de Juárez, Puebla. Acceso desde la carretera Xicotepec-Huauchinango, desviándose en el km 8 hacia la comunidad.', NULL, NULL, NULL, NULL, 'Sendero natural de tierra con tramos empedrados por raíces y rocas.

Incluye dos cruces de arroyo poco profundos (se puede pasar con botas de agua o descalzo).

El último tramo tiene una pendiente moderada hacia la cascada. Distancia: 3.5 km, Duración: 1:45 h.', 'Se recomienda ir con guía local o persona que conozca la ruta, ya que el desvío desde la carretera principal no está señalizado.

Llevar traje de baño, toalla, calzado que se pueda mojar, agua y snacks.

Evitar visitar en época de lluvias intensas por crecimiento del arroyo.', NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/19dce9f307de.webp', 'Cascada El Salto – foto 1', 1), (@id, '/img/ed71a1d03826.webp', 'Cascada El Salto – foto 2', 2);

-- [naturaleza / senderos-y-miradores] Cerro Los Limones
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), 'Cerro Los Limones', 'Vistas panorámicas y senderos envueltos en neblina', 'Una aventura de senderos envueltos en una neblina refrescante y densa. El Cerro de Los Limones ofrece un microclima único con vegetación exuberante y paisajes etéreos, ideal para quienes buscan conectarse con la naturaleza en un ambiente de tranquilidad, frescura y misterio.', 'Comunidad de Los Limones, Xicotepec de Juárez, Puebla (parte de las zonas núcleo de los Senderos de Xicotepec).', NULL, NULL, NULL, NULL, 'Sendero natural de tierra y lodo debido a la humedad constante de la neblina.

Presenta raíces de árboles expuestas y rocas resbalosas.

La visibilidad puede reducirse drásticamente en ciertas horas del día, lo que exige precaución en los bordes del sendero. (6 km, 2:30 h).', 'Se recomienda salir temprano (antes de las 10:00 AM) para evitar la neblina más densa si se tiene poca experiencia.

Llevar ropa abrigadora y cortavientos (la temperatura desciende notablemente), botas de trekking con excelente tracción, impermeable y una linterna frontal por seguridad.', NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/6784a898ef05.webp', 'Cerro Los Limones – foto 1', 1), (@id, '/img/f4bb04a926cf.webp', 'Cerro Los Limones – foto 2', 2);

-- [naturaleza / senderos-y-miradores] Vía Panorámica a Nactancas
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), 'Vía Panorámica a Nactancas', NULL, 'Una ruta de montaña que conduce hacia la comunidad de Nactanca Ejido, ofreciendo vistas abiertas de los valles y laderas de la Sierra Norte. El recorrido combina ascensos graduales con tramos de mirador natural, ideal para quienes buscan contemplación, fotografía de paisaje y una caminata de exigencia moderada en un entorno de bosque de niebla.', 'Zona núcleo de Nactanca Ejido, municipio de Xicotepec de Juárez, Puebla. Una de las cinco comunidades de acceso al proyecto Senderos de Xicotepec.', NULL, NULL, NULL, NULL, 'Sendero de montaña con caminos de terracería y brecha, de tránsito relativamente fácil pero con ascenso sostenido.

Presenta un desnivel acumulado de 410 m (con un ascenso neto de 210 m), por lo que requiere buena condición física.

El terreno es firme, aunque algunas zonas pueden estar húmedas o con piedras sueltas. (8.97 km, 2:50 h).', 'Se recomienda recorrerla con guía local capacitado o apoyándose en la señalética oficial del proyecto y la app de navegación.

Llevar calzado de trekking con tracción, suficiente agua, protector solar y una capa cortavientos, ya que en los tramos altos el viento y la neblina pueden aparecer de forma repentina.

Evitar iniciar el descenso al atardecer.', NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/034775c5cac8.webp', 'Vía Panorámica a Nactancas – foto 1', 1), (@id, '/img/283c1106369f.webp', 'Vía Panorámica a Nactancas – foto 2', 2);

-- [naturaleza / senderos-y-miradores] Los Arroyos
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), 'Los Arroyos', NULL, 'Un sendero de inmersión total en la naturaleza que conecta las zonas altas con las áreas de pozas naturales. Rodeado de vegetación densa, el sonido constante del agua acompaña toda la caminata, creando una experiencia refrescante, aventurera y de desconexión total.', 'Zona de Los Arroyos, conectando con las zonas de pozas naturales en las afueras de Xicotepec de Juárez.', NULL, NULL, NULL, NULL, 'Brecha de terracería y sendero natural con vegetación densa a los lados.

El terreno es irregular, con raíces expuestas, piedras y zonas de lodo por la humedad del ambiente. (4 km, 2:00 h).', 'Uso obligatorio de pantalón largo, repelente de insectos y botas de trekking o tenis con excelente tracción.

No se recomienda realizar esta ruta en época de lluvias intensas debido al riesgo de resbalones y crecimiento de los arroyos.', NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/ad18eb14405b.webp', 'Los Arroyos – foto 1', 1), (@id, '/img/cc7c7be923cf.webp', 'Los Arroyos – foto 2', 2);

-- [naturaleza / rios-y-travesias] El Cajón
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), 'El Cajón', 'Ríos, cañones y travesías de alta exigencia', 'Una ruta alternativa ubicada a solo 30 minutos del centro de Xicotepec de Juárez. Es un recorrido de aproximadamente 8 km que serpentea entre montañas y el río, ofreciendo paisajes de rocas imponentes y vegetación densa de la Sierra Norte. Ideal para quienes buscan una experiencia inmersiva con agua como protagonista.', 'Zona de El Cajón, a unos 30 minutos del centro de Xicotepec de Juárez, Puebla. Acceso desde la carretera principal con desvío hacia la zona de Los Limones.', NULL, NULL, NULL, NULL, 'Sendero natural de tierra con tramos de brecha, piedras sueltas y raíces expuestas.

El terreno es irregular y presenta algunas pendientes moderadas.

El acceso vehicular requiere doble tracción (4x4), especialmente en época de lluvias, ya que el camino de acceso puede enlodarse. (8.37 km, 2:39 h).', 'Aunque la ruta está relativamente bien marcada, se aconseja ir acompañado o con guía local en la primera visita.

No apto para sillas de ruedas. Llevar calzado de trekking o tenis con buena tracción (no sandalias), suficiente agua, protector solar y repelente de insectos.

Evitar el recorrido en época de lluvias intensas por el crecimiento del río.', NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/4b5fcfe16454.webp', 'El Cajón – foto 1', 1), (@id, '/img/c7ae7e5ac581.webp', 'El Cajón – foto 2', 2);

-- [naturaleza / rios-y-travesias] Las Nactancas
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), 'Las Nactancas', NULL, 'Una travesía extrema que lleva al visitante al corazón de la zona núcleo de Nactanca Ejido. Es una ruta de alta exigencia física que combina ascensos pronunciados, descensos técnicos y cruces de río, ofreciendo una experiencia de desconexión total en uno de los entornos más salvajes de los Senderos de Xicotepec.', 'Zona núcleo de Nactanca Ejido, municipio de Xicotepec de Juárez, Puebla. Una de las cinco comunidades de acceso oficial al proyecto Senderos de Xicotepec.', NULL, NULL, NULL, NULL, 'Sendero de montaña con terreno irregular, piedras resbalosas y múltiples cruces de río.

Presenta ascensos y descensos pronunciados que demandan muy buena condición física, equilibrio y experiencia en caminatas de alta montaña.

No apto para personas con movilidad reducida ni para principiantes. (5 km, 3:00 h).', 'Se recomienda realizar esta ruta únicamente con guía local certificado.

Llevar botas de trekking con excelente tracción, ropa que se pueda mojar, bolsa impermeable para pertenencias, agua y alimentos energéticos.

No realizar en época de lluvias por el riesgo de crecida de los ríos. Informar a alguien de confianza sobre el recorrido antes de iniciar.', NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/26c5af499504.webp', 'Las Nactancas – foto 1', 1), (@id, '/img/f5ff2a3dee74.webp', 'Las Nactancas – foto 2', 2);

-- [naturaleza / agroturismo] Ruta del Café
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), 'Ruta del Café', 'Conecta con la tierra y la gente local', 'Un recorrido educativo y cultural por las fincas cafetaleras de Xicotepec. El visitante aprende sobre el proceso completo del café de altura: desde la siembra y cosecha del grano hasta el tostado y la degustación. Una experiencia que combina naturaleza, tradición y gastronomía local.', 'Fincas cafetaleras en las comunidades de San Lorenzo y Los Limones, Xicotepec de Juárez. El punto de encuentro suele ser en el centro de Xicotepec y de ahí se traslada a los visitantes.', NULL, NULL, NULL, NULL, 'Caminata por senderos amplios y bien mantenidos dentro de las parcelas de café.

El terreno es mayormente plano o con ligera pendiente. Se camina bajo la sombra de los árboles de café, por lo que es fresco y agradable.

Apto para la mayoría de las personas, incluyendo familias con niños y adultos mayores activos. (3 km, 2:30 h).', 'Es obligatorio ir con guía, generalmente el propietario de la finca o un guía local certificado.

La experiencia incluye degustación de café, por lo que se recomienda no llevar alimentos antes del recorrido.

Llevar ropa cómoda, calzado cerrado y cámara fotográfica.', NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/fb343246b9ab.webp', 'Ruta del Café – foto 1', 1), (@id, '/img/57fcde985b4d.webp', 'Ruta del Café – foto 2', 2);

-- [naturaleza / agroturismo] Circuito San Pedro Ixtla
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), 'Circuito San Pedro Ixtla', NULL, 'Una ruta rural inmersiva que atraviesa tradicionales cafetales y el corazón de una acogedora comunidad nahua. Ofrece una auténtica experiencia de agroturismo, permitiendo al visitante conocer de cerca el proceso del café de Xicotepec mientras disfruta de paisajes verdes y la calidez de la gente local.', 'Comunidad de San Pedro Ixtla, municipio de Xicotepec de Juárez, Puebla.', NULL, NULL, NULL, NULL, 'Senderos rurales de tierra y tramos de terracería dentro de la comunidad.

El terreno es mayormente plano o con pendientes suaves, pero puede presentar lodo después de las lluvias.

Se recomienda calzado que se pueda ensuciar. (4 km, 2:00 h).', 'Se recomienda contratar a un guía de la propia comunidad para apoyar la economía local y aprender sobre el proceso del café.

Llevar agua, sombrero y respeto por las costumbres y espacios privados de la comunidad.', NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/32d2386f47fc.webp', 'Circuito San Pedro Ixtla – foto 1', 1), (@id, '/img/86dcde18dfd3.webp', 'Circuito San Pedro Ixtla – foto 2', 2);

-- [festividades-y-tradiciones / ferias] Feria Regional de la Primavera
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'ferias'), 'Feria Regional de la Primavera', NULL, 'Es una de las celebraciones más importantes de Xicotepec. Se realiza durante Semana Santa y reúne actividades ganaderas, agrícolas, comerciales, artesanales y culturales. También cuenta con espectáculos musicales, exposiciones de floricultura y muestras de productos regionales.', NULL, NULL, NULL, NULL, 'Durante Semana Santa, entre marzo y abril.', NULL, NULL, 'Actividades destacadas:
Exposición ganadera y agrícola.
Exhibición y venta de flores.
Exposición de artesanías y productos regionales.
Presentaciones musicales y culturales.
Gastronomía y comercio local.
Actividades recreativas y familiares.', 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/3a41aabcbabb.webp', 'Feria Regional de la Primavera – foto 1', 1), (@id, '/img/a5f94bb7d0c0.webp', 'Feria Regional de la Primavera – foto 2', 2);

-- [festividades-y-tradiciones / ferias] Carnaval
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'ferias'), 'Carnaval', NULL, 'Es una celebración llena de música, baile y color. Incluye comparsas, disfraces y danzas tradicionales que reflejan la mezcla de costumbres indígenas y europeas', NULL, NULL, NULL, NULL, 'Febrero, generalmente.', NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/d5501440ab49.webp', 'Carnaval – foto 1', 1);

-- [festividades-y-tradiciones / ferias] Dia de muertos
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'ferias'), 'Dia de muertos', NULL, 'Es una tradición dedicada a recordar y honrar a los seres queridos que han fallecido. Las familias preparan altares con flores de cempasúchil, veladoras, fotografías, alimentos y otros elementos simbólicos.

Fecha: 30 de octubre al 2 de noviembre.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/d50e28115145.webp', 'Dia de muertos – foto 1', 1);

-- [festividades-y-tradiciones / ferias] Aniversario de Pueblo Mágico
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'ferias'), 'Aniversario de Pueblo Mágico', NULL, 'Xicotepec recibió el nombramiento de Pueblo Mágico el 30 de noviembre de 2012. Este reconocimiento distingue su patrimonio cultural, histórico, natural y gastronómico.
El aniversario representa una oportunidad para destacar los atractivos del municipio y promover su identidad turística. Las actividades pueden incluir eventos culturales, presentaciones artísticas, exposiciones y recorridos para dar a conocer sus tradiciones y lugares emblemáticos.', NULL, NULL, NULL, NULL, 'del 28 al 30 de noviembre', NULL, NULL, 'Presentaciones de danzas folklóricas.
Conciertos y música regional.
Exposiciones y venta de artesanías.
Muestras gastronómicas.
Festival de la Huasteca.
Presentaciones de huapango.', 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/6c45902ad1d0.webp', 'Aniversario de Pueblo Mágico – foto 1', 1), (@id, '/img/a41fdbcfa785.webp', 'Aniversario de Pueblo Mágico – foto 2', 2);

-- [festividades-y-tradiciones / celebraciones-religiosas] Fiesta de San Juan Bautista
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'celebraciones-religiosas'), 'Fiesta de San Juan Bautista', NULL, 'San Juan Bautista es una de las figuras religiosas más importantes de Xicotepec. Su celebración se realiza el 24 de junio y está vinculada con la parroquia que lleva su nombre y con las antiguas tradiciones de La Xochipila.
Durante esta fecha se llevan a cabo actos religiosos, procesiones y actividades comunitarias. La celebración tiene un significado especial porque coincide con la festividad tradicional dedicada a Juan Techachalco, lo que muestra la convivencia histórica entre las creencias católicas y las prácticas indígenas de la región.
Esta festividad representa la unión entre la fe, la historia y las raíces culturales de los habitantes de Xicotepec.', NULL, NULL, NULL, NULL, '24 de junio', NULL, NULL, 'Celebraciones religiosas y oraciones.
Procesiones y muestras de devoción.
Reuniones comunitarias.
Actividades tradicionales relacionadas con La Xochipila.', 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/642a7dcf45c0.webp', 'Fiesta de San Juan Bautista – foto 1', 1), (@id, '/img/70b963287e41.webp', 'Fiesta de San Juan Bautista – foto 2', 2);

-- [festividades-y-tradiciones / celebraciones-religiosas] Celebración de la Virgen de Guadalupe
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'celebraciones-religiosas'), 'Celebración de la Virgen de Guadalupe', NULL, 'La celebración de la Virgen de Guadalupe es una de las festividades religiosas más importantes del municipio. Tiene como uno de sus principales referentes la monumental imagen de la Virgen de Guadalupe, ubicada en un cerro de Xicotepec y considerada uno de los atractivos religiosos más representativos del lugar.
Cada año, los creyentes acuden para expresar su devoción mediante oraciones, visitas y peregrinaciones. La fecha reúne a familias y grupos religiosos que participan en actividades de agradecimiento y homenaje.', NULL, NULL, NULL, NULL, '12 de diciembre', NULL, NULL, 'Peregrinaciones hacia la imagen monumental.
Oraciones y celebraciones religiosas.
Colocación de flores y ofrendas.
Reuniones familiares y comunitarias.', 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/4b026ec68f50.webp', 'Celebración de la Virgen de Guadalupe – foto 1', 1), (@id, '/img/212ebb78704a.webp', 'Celebración de la Virgen de Guadalupe – foto 2', 2);

-- [festividades-y-tradiciones / celebraciones-religiosas] Semana Santa
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'celebraciones-religiosas'), 'Semana Santa', NULL, 'La Semana Santa es un periodo de reflexión y tradición religiosa en el que se recuerda la pasión, muerte y resurrección de Jesucristo. En Xicotepec, esta celebración forma parte de las actividades de la comunidad católica.
Durante estos días, los fieles participan en ceremonias religiosas, misas y actividades relacionadas con la representación de los últimos momentos de la vida de Jesús.
Esta temporada también coincide con la Feria Regional de la Primavera, por lo que el municipio recibe visitantes que buscan participar tanto en las actividades religiosas como en los eventos culturales y turísticos.', NULL, NULL, NULL, NULL, 'Marzo o abril, según el calendario religioso.', NULL, NULL, 'Celebraciones litúrgicas.
Misas y momentos de oración.
Procesiones religiosas.
Representaciones de la pasión de Cristo, según la programación local.', 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/01b7bcd50bb5.webp', 'Semana Santa – foto 1', 1), (@id, '/img/7e121ca5ca56.webp', 'Semana Santa – foto 2', 2);

-- [festividades-y-tradiciones / rituales-nahuas] Fiesta de Juan Techachalco
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'rituales-nahuas'), 'Fiesta de Juan Techachalco', NULL, 'La fiesta de Juan Techachalco es una de las manifestaciones culturales más importantes de Xicotepec. Se realiza en el Centro Ceremonial de La Xochipila y reúne elementos de las antiguas creencias indígenas con expresiones religiosas que se han incorporado a lo largo de la historia.
La celebración comienza con los preparativos del espacio ceremonial, que incluyen la elaboración de ramos, collares y adornos de flores. También participan grupos de danzantes y personas encargadas de preparar alimentos para quienes forman parte de las actividades.', NULL, NULL, NULL, NULL, 'Noche del 23 y 24 de junio.', NULL, NULL, 'Adorno de la peña con flores.
Elaboración de ramos y collares.
Danzas tradicionales.
Colocación de ofrendas.
Música ceremonial.
Reuniones de mayordomos y participantes.', 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/d3c76d50faab.webp', 'Fiesta de Juan Techachalco – foto 1', 1), (@id, '/img/df327d7fd603.webp', 'Fiesta de Juan Techachalco – foto 2', 2);

-- [festividades-y-tradiciones / rituales-nahuas] Ceremonia de enfloramiento
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'rituales-nahuas'), 'Ceremonia de enfloramiento', NULL, 'El enfloramiento es una práctica tradicional que consiste en adornar el espacio ceremonial con flores y otros elementos simbólicos. Se realiza como una forma de respeto, agradecimiento y preparación para las actividades rituales.
Durante esta ceremonia se colocan flores y velas en la peña de La Xochipila. Los adornos representan la vida, la naturaleza y la importancia espiritual del lugar.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/9cce97c5dee4.webp', 'Ceremonia de enfloramiento – foto 1', 1);

-- [festividades-y-tradiciones / rituales-nahuas] Ofrendas y agradecimiento
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'rituales-nahuas'), 'Ofrendas y agradecimiento', NULL, 'Las ofrendas forman parte esencial de los rituales que se realizan en La Xochipila. A través de ellas, los participantes expresan agradecimiento y realizan peticiones relacionadas con la salud, la prosperidad, el bienestar y las actividades agrícolas.
Entre los elementos que pueden encontrarse en las ofrendas están las flores, alimentos, veladoras y otros objetos de valor simbólico. Cada elemento tiene un significado dentro de las creencias de quienes participan en las ceremonias.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/f66656bcb5b9.webp', 'Ofrendas y agradecimiento – foto 1', 1);

-- [festividades-y-tradiciones / rituales-nahuas] Danzas tradicionales y música ceremonial
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'rituales-nahuas'), 'Danzas tradicionales y música ceremonial', NULL, 'Las danzas son una forma de transmitir la memoria histórica y cultural de los pueblos originarios. Durante las celebraciones de La Xochipila participan grupos de danzantes que realizan movimientos ceremoniales acompañados por música e instrumentos tradicionales.
Uno de los instrumentos más representativos es el teponaztli, un instrumento prehispánico de percusión elaborado en madera que produce sonidos mediante golpes sobre sus lengüetas.

Su presencia durante las ceremonias tiene un valor simbólico, pues forma parte de la identidad musical y ritual de esta tradición.
Las danzas y los sonidos ceremoniales permiten que las nuevas generaciones conozcan y mantengan vivas las expresiones culturales heredadas de sus antepasados.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/932d791333d2.webp', 'Danzas tradicionales y música ceremonial – foto 1', 1), (@id, '/img/afd40235d0be.webp', 'Danzas tradicionales y música ceremonial – foto 2', 2);

-- [festividades-y-tradiciones / eventos-culturales] Festival del Café (Cafetzín)
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'eventos-culturales'), 'Festival del Café (Cafetzín)', NULL, 'El café es uno de los productos más representativos de Xicotepec debido a las condiciones naturales de la Sierra Norte de Puebla, donde el clima y la vegetación favorecen su cultivo.
El Festival del Café, conocido como Cafetzín, es un encuentro que busca reconocer la importancia de esta actividad para la economía y la identidad del municipio.', NULL, NULL, NULL, NULL, 'del 02 al 05 de febrero', NULL, NULL, 'Exposición de productores cafetaleros.
Degustaciones de café regional.
Exhibición y venta de productos derivados.
Actividades culturales y gastronómicas.
Promoción de la tradición cafetalera.', 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/365dad591de8.webp', 'Festival del Café (Cafetzín) – foto 1', 1), (@id, '/img/ec56dec5d35b.webp', 'Festival del Café (Cafetzín) – foto 2', 2);

-- [festividades-y-tradiciones / eventos-culturales] Festival del Molote y el Maíz (Centeotl)
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'eventos-culturales'), 'Festival del Molote y el Maíz (Centeotl)', NULL, 'En Xicotepec se ha impulsado el Festival del Molote y el Maíz, conocido como Centeotl, un encuentro gastronómico y cultural que busca destacar el valor de este alimento y promover las tradiciones culinarias de la región.
Durante el festival se da protagonismo a los molotes, preparaciones tradicionales elaboradas con masa y diferentes rellenos. También se reconoce la importancia del maíz como ingrediente esencial en la alimentación y como parte de la herencia cultural de los pueblos.', NULL, NULL, NULL, NULL, '28 y 29 de septiembre', NULL, NULL, 'Muestras gastronómicas.
Elaboración y degustación de molotes.
Promoción de productos derivados del maíz.
Participación de productores y comerciantes.
Actividades culturales relacionadas con la gastronomía.', 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/04451019b5e6.webp', 'Festival del Molote y el Maíz (Centeotl) – foto 1', 1), (@id, '/img/178407f2bffe.webp', 'Festival del Molote y el Maíz (Centeotl) – foto 2', 2);

-- [festividades-y-tradiciones / eventos-culturales] Festival Xantolo: Fiesta de la Vida y la Muerte
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'festividades-y-tradiciones' AND s.slug = 'eventos-culturales'), 'Festival Xantolo: Fiesta de la Vida y la Muerte', NULL, 'El Xantolo es una tradición de origen indígena relacionada con la celebración de los fieles difuntos, especialmente arraigada en la región Huasteca.
En Xicotepec se ha incorporado a la programación de eventos culturales como una forma de promover las tradiciones relacionadas con el Día de Muertos y la memoria de los antepasados.
Esta celebración busca destacar el significado de la vida y la muerte mediante expresiones artísticas, música, danzas, vestimentas tradicionales y elementos simbólicos.', NULL, NULL, NULL, NULL, 'del 31 de octubre al 02 de noviembre', NULL, NULL, 'Danzas tradicionales.
Música y vestimentas ceremoniales.
Flores y ofrendas.
Expresiones artísticas relacionadas con la muerte.
Actividades culturales y comunitarias.', 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/85a37ab097ae.webp', 'Festival Xantolo: Fiesta de la Vida y la Muerte – foto 1', 1), (@id, '/img/c629ef05e01b.webp', 'Festival Xantolo: Fiesta de la Vida y la Muerte – foto 2', 2);

-- [servicios-turisticos / hospedaje] Hotel Mi Ranchito
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'hospedaje'), 'Hotel Mi Ranchito', NULL, 'Hotel tranquilo con vista a las montañas junto a la autopista 130, cerca de la parroquia de San Juan Bautista y el Museo Casa de Carranza. Sus habitaciones ofrecen Wi-Fi gratis, TV, ventilador y servicio al cuarto (opciones con A/C, sofá y familiares). Cuenta con estacionamiento gratuito, restaurante, bar, piscina, terraza, jardín, área infantil, cancha de baloncesto y espacio para eventos.', NULL, NULL, '764 764 0212', 5, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/17bb42a13408.webp', 'Hotel Mi Ranchito – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa', 'estacionamiento');

-- [servicios-turisticos / hospedaje] Hotel y Restaurante El Cafetalero
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'hospedaje'), 'Hotel y Restaurante El Cafetalero', NULL, 'Hotel ubicado sobre el bulevar principal con fácil acceso a los alrededores. Ofrece aire acondicionado, Wi-Fi gratis, lavandería y restaurante. Destaca por su excelente relación calidad-precio, limpieza y buen servicio.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/4732bdd1a0fe.webp', 'Hotel y Restaurante El Cafetalero – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- [servicios-turisticos / hospedaje] Hotel Tres Reinas
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'hospedaje'), 'Hotel Tres Reinas', NULL, 'Acogedor hotel en el centro histórico que destaca por su excelente atención. Sus habitaciones son amplias, cómodas y muy limpias, y cuenta con un restaurante propio de gran reputación entre los visitantes.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/e6d8ee9c1ab3.webp', 'Hotel Tres Reinas – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas');

-- [servicios-turisticos / transporte] Central Villa De Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'transporte'), 'Central Villa De Xicotepec', NULL, 'Principal terminal donde convergen las líneas de autotransporte de la región. Ubicada a orilla de carretera para facilitar conexiones rápidas hacia destinos regionales y nacionales. Cuenta con sanitarios públicos y accesos adaptados para sillas de ruedas.', NULL, NULL, '764 764 0212', 5, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/266d31175651.webp', 'Central Villa De Xicotepec – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('senas', 'rampa', 'estacionamiento');

-- [servicios-turisticos / transporte] Terminal Estrella Blanca
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'transporte'), 'Terminal Estrella Blanca', NULL, 'Terminal con servicio las 24 horas que aloja líneas como Autobuses Futura. Ofrece traslados directos y de primera clase hacia la Central del Norte (CDMX), Tulancingo, Huauchinango y Poza Rica, y cuenta con rampas y accesos adaptados para personas con discapacidad motriz.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/041e985713ae.webp', 'Terminal Estrella Blanca – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas');

-- [servicios-turisticos / transporte] Combis De La Sierra Norte
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'transporte'), 'Combis De La Sierra Norte', NULL, 'Terminal céntrica clave para abordar camionetas colectivas con conexión a 20 rutas dentro del municipio y la Sierra Norte. Es una opción económica e ideal para viajar de forma independiente hacia pueblos mágicos cercanos como Huauchinango.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/5b0e9f3a2e68.webp', 'Combis De La Sierra Norte – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille');

-- [servicios-turisticos / transporte] Turibús Xicotepec
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'transporte'), 'Turibús Xicotepec', NULL, 'Recorrido panorámico que te lleva a conocer las historias y atractivos más emblemáticos del municipio, visitando la Parroquia de San Juan Bautista, los Murales del Panteón Municipal y la Monumental Virgen de Guadalupe. Tiene capacidad para 22 pasajeros y requiere registro previo en la Dirección de Turismo (planta baja de Presidencia).', NULL, NULL, '764 764 0212', 5, NULL, NULL, NULL, NULL, 4);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/fcc26782c301.webp', 'Turibús Xicotepec – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas');

-- [servicios-turisticos / guias] Módulos de Información en el Zócalo
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'guias'), 'Módulos de Información en el Zócalo', NULL, 'Operados por el Ayuntamiento en la plaza principal, donde puedes solicitar guías locales certificados para recorridos a pie por el Centro Ceremonial La Xochipila y museos locales, con explicaciones sobre la historia prehispánica y cafetalera.', NULL, NULL, '764 764 0212', 5, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/89b8a66b1957.webp', 'Módulos de Información en el Zócalo – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa', 'estacionamiento');

-- [servicios-turisticos / guias] Guías del Turibús Local
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'guias'), 'Guías del Turibús Local', NULL, 'Servicio de recorridos continuos los fines de semana hacia miradores y alrededores del pueblo. Las unidades incluyen un guía a bordo encargado de narrar los datos culturales e históricos y acompañar al grupo en cada parada.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/90229f13df89.webp', 'Guías del Turibús Local – foto 1', 1);

-- [servicios-turisticos / guias] Guías de Naturaleza y Senderismo
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'guias'), 'Guías de Naturaleza y Senderismo', NULL, 'Operadores particulares y guías comunitarios especializados en turismo de aventura para rutas demandantes, como el ascenso a la Cruz Celestial y caminatas rurales por comunidades cafetaleras y los Senderos de Xicotepec.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/38828f5b64fd.webp', 'Guías de Naturaleza y Senderismo – foto 1', 1);

-- [servicios-turisticos / centros-de-informacion] Módulo de Información Turística del Zócalo
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'centros-de-informacion'), 'Módulo de Información Turística del Zócalo', NULL, 'Ubicado en la plaza principal frente al Palacio Municipal y las letras monumentales. Operado por el Ayuntamiento, ofrece horarios del Turibús, mapas impresos de los Senderos de Xicotepec y asignación de guías acreditados, con atención prioritaria de viernes a domingo.', NULL, NULL, '764 764 0212', 5, NULL, NULL, NULL, NULL, 1);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/ba8d38b30db9.webp', 'Módulo de Información Turística del Zócalo – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa', 'estacionamiento');

-- [servicios-turisticos / centros-de-informacion] Oficinas del Ayuntamiento (Cultura y Turismo)
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'centros-de-informacion'), 'Oficinas del Ayuntamiento (Cultura y Turismo)', NULL, 'Ubicadas en el edificio histórico sobre la calle Allende, donde se gestionan los registros turísticos del municipio. Funcionan como punto de atención directa para solicitar informes sobre eventos locales y orientación general cuando el módulo del Zócalo está saturado.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 2);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/40e4136f0f53.webp', 'Oficinas del Ayuntamiento (Cultura y Turismo) – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- [servicios-turisticos / centros-de-informacion] Adventy Travels (Agencia de Viajes Local)
INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES ((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'servicios-turisticos' AND s.slug = 'centros-de-informacion'), 'Adventy Travels (Agencia de Viajes Local)', NULL, 'Primera agencia física registrada ante la Secretaría de Turismo en Xicotepec. Funciona como centro informativo privado para cotizar tours completos, transporte hacia cascadas de la Sierra Norte y caminatas guiadas con itinerarios específicos.', NULL, NULL, '764 764 0212', 4, NULL, NULL, NULL, NULL, 3);
SET @id = LAST_INSERT_ID();
INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES (@id, '/img/b9e322ff1dba.webp', 'Adventy Travels (Agencia de Viajes Local) – foto 1', 1);
INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN ('braille', 'senas', 'rampa');

-- Galerías decorativas de las subcategorías de Xicotepec
INSERT INTO imagenes_subcategoria (id_destino, id_subcategoria, url, orden) VALUES
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), '/img/181de9c0f521.webp', 1),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), '/img/48dcf9235d6b.webp', 2),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), '/img/4b6e2f45b5b9.webp', 3),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'vinos-y-licores'), '/img/d26b0e6057d5.webp', 4),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), '/img/c5cfc3121c57.webp', 1),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), '/img/422c8006ebdd.webp', 2),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), '/img/c2123ac61da1.webp', 3),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'gastronomia' AND s.slug = 'dulces-tipicos'), '/img/3bebab984a7c.webp', 4),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), '/img/2ce32d6195dc.webp', 1),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), '/img/1232b861f457.webp', 2),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), '/img/19dce9f307de.webp', 3),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'cascadas-y-pozas'), '/img/24e16f80a955.webp', 4),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), '/img/283c1106369f.webp', 1),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), '/img/034775c5cac8.webp', 2),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), '/img/f4bb04a926cf.webp', 3),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'senderos-y-miradores'), '/img/6784a898ef05.webp', 4),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), '/img/f5ff2a3dee74.webp', 1),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), '/img/ab4649d3bda3.webp', 2),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), '/img/26c5af499504.webp', 3),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'rios-y-travesias'), '/img/ae6ed15d97b5.webp', 4),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), '/img/32d2386f47fc.webp', 1),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), '/img/fb343246b9ab.webp', 2),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), '/img/de68b5c98bf5.webp', 3),
((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = 'naturaleza' AND s.slug = 'agroturismo'), '/img/57fcde985b4d.webp', 4);
