/**
 * Genera database/init_v2.sql a partir del contenido de la PWA (database/datos/xplora.json).
 * Uso:  node database/generar_init.js
 * Así la base de datos y la app siempre tienen los mismos datos.
 */
const fs = require("fs");
const path = require("path");

const data = JSON.parse(fs.readFileSync(path.join(__dirname, "datos/xplora.json"), "utf8"));
const TELEFONO_PLACEHOLDER = "764 764 0212"; // número del diseño (Figma); reemplazar por el real de cada negocio

// ---------- utilidades ----------
const q = (v) => (v === null || v === undefined || v === "" ? "NULL" : `'${String(v).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`);
const slug = (s) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const quitarAcentos = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Mapea la etiqueta de una caja de información del diseño al campo de la tabla
function campoDe(etiqueta) {
  const e = quitarAcentos(etiqueta || "");
  if (e.startsWith("descripcion") || e === "") return "descripcion";
  if (e.startsWith("ubicacion")) return "ubicacion";
  if (e.startsWith("tipo de camino")) return "tipo_camino";
  if (e.startsWith("recomendaciones")) return "recomendaciones";
  if (e.startsWith("fecha")) return "fecha_evento";
  if (e.startsWith("activ") || e.startsWith("elementos")) return "actividades";
  return "descripcion";
}
const juntar = (a, b) => (a ? `${a}\n\n${b}` : b);
const limpiarFecha = (v) => v.replace(/^fecha:\s*/i, "");

// ---------- convertir los bloques de la PWA en atractivos ----------
const atractivos = [];
const galerias = []; // fotos decorativas de cada subcategoría
for (const cat of data.categorias) {
  for (const sub of cat.subcategorias) {
    let orden = 0;
    let encabezado = null; // subtítulo que aparece antes del siguiente atractivo
    const nuevo = (nombre) => {
      const a = {
        sub: sub.slug, cat: cat.slug, nombre, orden: ++orden, encabezado,
        descripcion: "", ubicacion: null, horarios: null, telefono: null, fecha_evento: null,
        tipo_camino: null, recomendaciones: null, actividades: null, imagenes: [], accesibilidad: [],
      };
      atractivos.push(a);
      encabezado = null;
      return a;
    };

    for (const b of sub.bloques) {
      if (b.type === "heading") {
        encabezado = b.text;
      } else if (b.type === "gallery") {
        galerias.push({ cat: cat.slug, sub: sub.slug, images: b.images });
      } else if (b.type === "card") {
        const a = nuevo(b.title);
        // Separa líneas "Ubicación:" y "Horario ...:" que vienen dentro de la descripción
        const lineas = b.desc.split("\n");
        const resto = [];
        for (const l of lineas) {
          const m = l.match(/^\s*(Ubicaci[oó]n|Horario[^:]*):\s*(.+)$/i);
          if (m && /^ubic/i.test(m[1])) a.ubicacion = m[2].trim();
          else if (m) a.horarios = m[2].trim();
          else resto.push(l);
        }
        a.descripcion = resto.join("\n").trim();
        a.imagenes.push(b.image);
        a.accesibilidad = b.access;
        if (b.phone) a.telefono = TELEFONO_PLACEHOLDER;
      } else if (b.type === "place") {
        const a = nuevo(b.title);
        a.descripcion = b.desc;
        a.imagenes.push(...b.images);
        for (const i of b.info) a[campoDe(i.label)] = i.value;
      } else if (b.type === "duo") {
        const conTitulo = b.cols.filter((c) => c.title);
        // Un solo título = un atractivo que ocupa las dos columnas (festividades)
        const grupos = conTitulo.length === 1 ? [{ title: conTitulo[0].title, cols: b.cols }] : conTitulo.map((c) => ({ title: c.title, cols: [c] }));
        for (const g of grupos) {
          const a = nuevo(g.title);
          for (const c of g.cols) {
            a.imagenes.push(...c.images);
            for (const f of c.fields) {
              let campo = campoDe(f.label);
              if (campo === "descripcion" && /^actividades/i.test(f.value)) campo = "actividades";
              const valor = campo === "fecha_evento" ? limpiarFecha(f.value) : f.value;
              a[campo] = campo === "descripcion" || campo === "actividades" ? juntar(a[campo], valor) : valor;
            }
          }
        }
      }
    }
  }
}

// ---------- escribir el SQL ----------
const out = [];
const w = (s = "") => out.push(s);

w(`-- ======================================================================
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
`);

// Estados
const ESTADOS = [
  ["Aguascalientes", "aguascalientes"], ["Baja California", "baja-california"], ["Baja California Sur", "baja-california-sur"],
  ["Campeche", "campeche"], ["Chiapas", "chiapas"], ["Chihuahua", "chihuahua"], ["Ciudad de México", "cdmx"],
  ["Coahuila", "coahuila"], ["Colima", "colima"], ["Durango", "durango"], ["Estado de México", "estado-mexico"],
  ["Guanajuato", "guanajuato"], ["Guerrero", "guerrero"], ["Hidalgo", "hidalgo"], ["Jalisco", "jalisco"],
  ["Michoacán", "michoacan"], ["Morelos", "morelos"], ["Nayarit", "nayarit"], ["Nuevo León", "nuevo-leon"],
  ["Oaxaca", "oaxaca"], ["Puebla", "puebla"], ["Querétaro", "queretaro"], ["Quintana Roo", "quintana-roo"],
  ["San Luis Potosí", "san-luis-potosi"], ["Sinaloa", "sinaloa"], ["Sonora", "sonora"], ["Tabasco", "tabasco"],
  ["Tamaulipas", "tamaulipas"], ["Tlaxcala", "tlaxcala"], ["Veracruz", "veracruz"], ["Yucatán", "yucatan"],
  ["Zacatecas", "zacatecas"],
];
const TEXTOS = JSON.parse(fs.readFileSync(path.join(__dirname, "datos/textos.json"), "utf8"));
const num = (v) => (v === null || v === undefined ? "NULL" : String(v));
w("INSERT INTO estados (nombre, slug, imagen, resumen, descripcion, imagen_portada, latitud, longitud, tiene_portal) VALUES");
w(
  ESTADOS.map(([n, s]) => {
    const t = TEXTOS.estados[s] || {};
    return `(${q(n)}, ${q(s)}, ${q(`/images/estados/${s}.png`)}, ${q(t.resumen)}, ${q(t.descripcion)}, ${q(t.imagen_portada)}, ${num(t.latitud)}, ${num(t.longitud)}, ${s === "puebla" ? "TRUE" : "FALSE"})`;
  }).join(",\n") + ";\n"
);

// Destinos: los 12 Pueblos Mágicos de Puebla
const DESTACADOS = ["Xicotepec", "Huauchinango", "Pahuatlán", "Tetela de Ocampo"];
const XICO = TEXTOS.destinos.xicotepec;
w("INSERT INTO destinos (id_estado, nombre, nombre_corto, slug, resumen, descripcion, imagen, imagen_portada, latitud, longitud, tiene_portal, destacado) VALUES");
w(
  data.puebla.pueblos
    .map((p) => {
      const esXico = p.nombre === "Xicotepec";
      const nombre = esXico ? "Xicotepec de Juárez" : p.nombre;
      return `((SELECT id_estado FROM estados WHERE slug = 'puebla'), ${q(nombre)}, ${esXico ? q(XICO.nombre_corto) : "NULL"}, ${q(esXico ? "xicotepec" : slug(p.nombre))}, ${esXico ? q(XICO.resumen) : "NULL"}, ${esXico ? q(XICO.descripcion) : "NULL"}, ${q(p.imagen)}, ${esXico ? q(data.xicotepec.hero) : "NULL"}, ${esXico ? "20.27650000, -97.96110000" : "NULL, NULL"}, ${esXico ? "TRUE" : "FALSE"}, ${DESTACADOS.includes(p.nombre) ? "TRUE" : "FALSE"})`;
    })
    .join(",\n") + ";\n"
);

// Categorías y subcategorías (estructura común a todos los destinos)
const PLANTILLA = { naturaleza: "lugar", "cultura-e-historia": "ficha", "festividades-y-tradiciones": "ficha" };
w("INSERT INTO categorias (nombre, slug, plantilla, orden) VALUES");
w(data.categorias.map((c, i) => `(${q(c.titulo)}, ${q(c.slug)}, ${q(PLANTILLA[c.slug] || "tarjeta")}, ${i + 1})`).join(",\n") + ";\n");

w("INSERT INTO subcategorias (id_categoria, nombre, slug, icono, orden) VALUES");
w(
  data.categorias
    .flatMap((c) =>
      c.subcategorias.map((s, i) => `((SELECT id_categoria FROM categorias WHERE slug = ${q(c.slug)}), ${q(s.titulo)}, ${q(s.slug)}, ${q(s.icono)}, ${i + 1})`)
    )
    .join(",\n") + ";\n"
);

// Contenido propio de Xicotepec: fotos de cada categoría y textos de cada pestaña
const XID = "(SELECT id_destino FROM destinos WHERE slug = 'xicotepec')";
w("INSERT INTO destino_categoria (id_destino, id_categoria, imagen, imagen_portada) VALUES");
w(
  data.categorias
    .map((c, i) => `(${XID}, (SELECT id_categoria FROM categorias WHERE slug = ${q(c.slug)}), ${q(data.xicotepec.categoriaImgs[i])}, ${q(c.hero)})`)
    .join(",\n") + ";\n"
);
w("INSERT INTO destino_subcategoria (id_destino, id_subcategoria, titulo_seccion, introduccion) VALUES");
w(
  data.categorias
    .flatMap((c) =>
      c.subcategorias.map(
        (s) =>
          `(${XID}, (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = ${q(c.slug)} AND s.slug = ${q(s.slug)}), ${q(s.seccion)}, ${q(s.intro)})`
      )
    )
    .join(",\n") + ";\n"
);

// Tipos de accesibilidad
w("INSERT INTO tipos_accesibilidad (clave, nombre, icono) VALUES");
w(
  [
    ["rampa", "Acceso con rampa para silla de ruedas", "/img/rampa.webp"],
    ["senas", "Atención en lengua de señas", "/img/senas.webp"],
    ["braille", "Menú o señalética en braille", "/img/braille.webp"],
    ["estacionamiento", "Estacionamiento accesible", "/img/estacionamiento.webp"],
    ["audio_descripcion", "Audiodescripción", null],
    ["audio_nahuatl", "Información en audio en náhuatl", null],
  ]
    .map(([c, n, i]) => `(${q(c)}, ${q(n)}, ${q(i)})`)
    .join(",\n") + ";\n"
);

// Atractivos (uno por INSERT para poder ligar sus imágenes y accesibilidad con LAST_INSERT_ID)
// Calificación en estrellas (0 a 5) que muestra el diseño en algunas tarjetas
const CALIFICACIONES = JSON.parse(fs.readFileSync(path.join(__dirname, "datos/calificaciones.json"), "utf8"));
w(`-- ${atractivos.length} atractivos de Xicotepec`);
for (const a of atractivos) {
  const estrellas = (CALIFICACIONES[`${a.cat}/${a.sub}`] || {})[a.nombre];
  w(`-- [${a.cat} / ${a.sub}] ${a.nombre}`);
  w(
    `INSERT INTO atractivos (id_destino, id_subcategoria, nombre, encabezado, descripcion, ubicacion, horarios, telefono, calificacion, fecha_evento, tipo_camino, recomendaciones, actividades, orden) VALUES (` +
      `(SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), ` +
      `(SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = ${q(a.cat)} AND s.slug = ${q(a.sub)}), ` +
      [a.nombre, a.encabezado, a.descripcion || a.nombre, a.ubicacion, a.horarios, a.telefono].map(q).join(", ") +
      `, ${estrellas ?? "NULL"}, ` +
      [a.fecha_evento, a.tipo_camino, a.recomendaciones, a.actividades].map(q).join(", ") +
      `, ${a.orden});`
  );
  w("SET @id = LAST_INSERT_ID();");
  if (a.imagenes.length)
    w(`INSERT INTO imagenes_atractivo (id_atractivo, url, texto_alternativo, orden) VALUES ${a.imagenes.map((u, i) => `(@id, ${q(u)}, ${q(`${a.nombre} – foto ${i + 1}`)}, ${i + 1})`).join(", ")};`);
  if (a.accesibilidad.length)
    w(`INSERT INTO atractivo_accesibilidad (id_atractivo, id_tipo) SELECT @id, id_tipo FROM tipos_accesibilidad WHERE clave IN (${a.accesibilidad.map(q).join(", ")});`);
  w();
}

// Galerías decorativas
w(`-- Galerías decorativas de las subcategorías de Xicotepec`);
w("INSERT INTO imagenes_subcategoria (id_destino, id_subcategoria, url, orden) VALUES");
w(
  galerias
    .flatMap((g) =>
      g.images.map(
        (u, i) =>
          `((SELECT id_destino FROM destinos WHERE slug = 'xicotepec'), (SELECT s.id_subcategoria FROM subcategorias s JOIN categorias c ON c.id_categoria = s.id_categoria WHERE c.slug = ${q(g.cat)} AND s.slug = ${q(g.sub)}), ${q(u)}, ${i + 1})`
      )
    )
    .join(",\n") + ";\n"
);

fs.writeFileSync(path.join(__dirname, "init_v2.sql"), out.join("\n"));
console.log(`init_v2.sql generado: ${atractivos.length} atractivos, ${atractivos.reduce((n, a) => n + a.imagenes.length, 0)} imágenes`);
