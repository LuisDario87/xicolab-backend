-- ======================================================================
-- Migración 002 – Etapa 2: páginas genéricas por estado y por destino
-- Aplica sobre una base creada con la versión anterior de init_v2.sql.
-- NO borra atractivos ni fotos: solo agrega columnas/tablas y mueve datos.
-- Ojo: MySQL no puede deshacer ALTER TABLE; haz un respaldo antes.
-- Ejecutar una sola vez, en una sola conexión:
--   mysql -h localhost -P 3307 -u USUARIO -p xicolab_db < database/migraciones/002_paginas_genericas.sql
-- ======================================================================
USE xicolab_db;

-- 1. Estados: textos, portada y centro del mapa
ALTER TABLE estados
  ADD COLUMN resumen        VARCHAR(400)  NULL AFTER imagen,
  ADD COLUMN descripcion    TEXT          NULL AFTER resumen,
  ADD COLUMN imagen_portada VARCHAR(255)  NULL AFTER descripcion,
  ADD COLUMN latitud        DECIMAL(10,8) NULL AFTER imagen_portada,
  ADD COLUMN longitud       DECIMAL(11,8) NULL AFTER latitud;

-- 2. Destinos: título corto y resumen de la portada
ALTER TABLE destinos
  ADD COLUMN nombre_corto VARCHAR(60)  NULL AFTER nombre,
  ADD COLUMN resumen      VARCHAR(400) NULL AFTER slug;

-- 3. Fotos de cada categoría y textos de cada pestaña, ahora por destino
CREATE TABLE destino_categoria (
    id_destino      INT NOT NULL,
    id_categoria    INT NOT NULL,
    imagen          VARCHAR(255),
    imagen_portada  VARCHAR(255),
    PRIMARY KEY (id_destino, id_categoria),
    FOREIGN KEY (id_destino)   REFERENCES destinos(id_destino)     ON DELETE CASCADE,
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE destino_subcategoria (
    id_destino       INT NOT NULL,
    id_subcategoria  INT NOT NULL,
    titulo_seccion   VARCHAR(120),
    introduccion     TEXT,
    PRIMARY KEY (id_destino, id_subcategoria),
    FOREIGN KEY (id_destino)      REFERENCES destinos(id_destino)           ON DELETE CASCADE,
    FOREIGN KEY (id_subcategoria) REFERENCES subcategorias(id_subcategoria) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Los valores actuales eran de Xicotepec: se copian a sus filas
INSERT INTO destino_categoria (id_destino, id_categoria, imagen, imagen_portada)
SELECT d.id_destino, c.id_categoria, c.imagen, c.imagen_portada
  FROM destinos d CROSS JOIN categorias c WHERE d.slug = 'xicotepec';

INSERT INTO destino_subcategoria (id_destino, id_subcategoria, titulo_seccion, introduccion)
SELECT d.id_destino, s.id_subcategoria, s.titulo_seccion, s.introduccion
  FROM destinos d CROSS JOIN subcategorias s WHERE d.slug = 'xicotepec';

ALTER TABLE categorias    DROP COLUMN imagen, DROP COLUMN imagen_portada;
ALTER TABLE subcategorias DROP COLUMN titulo_seccion, DROP COLUMN introduccion;

-- 4. Textos que antes estaban fijos en el código de la PWA
UPDATE estados SET
  resumen = 'Naturaleza, tradición y arquitectura son algunos de los elementos que caracterizan a este estado. Aventúrate a conocer su capital que es Ciudad Patrimonio, y sus doce Pueblos Mágicos.',
  descripcion = 'Puebla, estado reconocido por su gran valor histórico, por la riqueza de una gastronomía que nos brinda los mejores moles, por la calidez de la gente, quienes siempre sonríen y que reciben a todo mundo con los brazos abiertos. Además, en cada uno de sus pueblos cuentan con una personalidad particular que espera ser descubierta por ti. La superficie del estado de Puebla forma parte de la Sierra Madre del Sur, la Sierra Madre Oriental y la Llanura Costera del Golfo. Su nombre significa simplemente “población”, según Fray Toribio de Benavente.

Colinda con los estados de Hidalgo, Veracruz, Oaxaca, Guerrero, Morelos, Tlaxcala y Estado de México. Su clima va desde el templado subhúmedo hasta el semiseco en sus diversas regiones; y tiene una temperatura media anual de 17.5 °C. Sus doce Pueblos Mágicos son Cuetzalan, Cholula, Atlixco, Chignahuapan, Zacatlán de las Manzanas, Huauchinango, Pahuatlán, Tlatlauquitepec, Huejotzingo, Tetela de Ocampo, Teziutlán y Xicotepec.',
  imagen_portada = '/img/4603dbdd1939.webp',
  latitud = 19.04, longitud = -98.2
WHERE slug = 'puebla';

UPDATE destinos SET
  nombre_corto = 'Xicotepec',
  resumen = 'Xicotepec destaca por sus montañas y su tradición cafetalera, siendo uno de los principales productores de café de Puebla. Su plaza principal ofrece cafeterías donde disfrutar de esta bebida tradicional.',
  descripcion = 'Enclavado entre las montañas de la Sierra Norte de Puebla, Xicotepec de Juárez es un destino que cautiva por su riqueza natural, sus tradiciones y la calidez de su gente. Reconocido como Pueblo Mágico, este rincón poblano combina paisajes montañosos, exuberante vegetación, historia y una identidad cultural que se descubre en cada uno de sus rincones. Sus calles, rodeadas de vegetación y arquitectura tradicional, invitan a recorrer un lugar donde las costumbres siguen vivas. Su tradición cafetalera es parte fundamental de su identidad, ofreciendo aromas y sabores que reflejan la esencia de la región. Entre sus atractivos destacan la monumental Virgen de Guadalupe, el Centro Ceremonial Xochipila, sus miradores y sus impresionantes paisajes naturales.

Xicotepec es un lugar para conectar con la naturaleza, conocer las raíces de la Sierra Norte y disfrutar de la hospitalidad de una comunidad que recibe a sus visitantes con los brazos abiertos. Un destino lleno de historia, cultura y experiencias que esperan ser descubiertas.'
WHERE slug = 'xicotepec';

