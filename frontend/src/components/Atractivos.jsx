import { useState } from "react";
import { mapsUrl } from "../data/sitio";
import ModalTelefono from "./ModalTelefono";
import { BotonOpiniones } from "./Opiniones";

const IconoPin = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" /></svg>
);
const IconoTel = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg>
);

const Foto = ({ img }) => <img src={img.url} alt={img.alt || ""} loading="lazy" />;

// Calificación de 0 a 5 estrellas (amarillas = llenas, beige = vacías), como en el diseño
function Estrellas({ valor }) {
  return (
    <div className="estrellas" role="img" aria-label={`Calificación: ${valor} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className={n <= valor ? "llena" : "vacia"} aria-hidden="true">
          <path d="M12 2.2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.1l-6.1 3.5 1.5-6.8-5.2-4.6 6.9-.7z" />
        </svg>
      ))}
    </div>
  );
}

function Caja({ titulo, children, icono }) {
  if (!children) return null;
  return (
    <div className="info-caja">
      <h4>
        {icono && <span aria-hidden="true">{icono} </span>}
        {titulo}
      </h4>
      {typeof children === "string" ? <p className="pre">{children}</p> : children}
    </div>
  );
}

// Plantilla "tarjeta": restaurantes, cafeterías, hospedaje, transporte...
// Con al menos 3 opiniones se muestra el promedio real; si no, la calificación del equipo (la del diseño)
const MIN_OPINIONES = 3;
const estrellasDe = (a) =>
  a.opiniones?.total >= MIN_OPINIONES ? Math.round(a.opiniones.promedio) : a.calificacion;

function Tarjeta({ a, accesibilidad, destino, destinoSlug, onLlamar }) {
  const estrellas = estrellasDe(a);
  return (
    <article className="establecimiento">
      <div className="est-imagen">
        {a.imagenes[0] ? <Foto img={a.imagenes[0]} /> : <div className="sin-foto">Foto próximamente</div>}
        {estrellas != null && <Estrellas valor={estrellas} />}
      </div>
      <div className="est-texto">
        <h3>{a.nombre}</h3>
        <p className="pre">{a.descripcion}</p>
        {a.ubicacion && <p className="est-dato"><strong>Ubicación:</strong> {a.ubicacion}</p>}
        {a.horarios && <p className="est-dato"><strong>Horario:</strong> {a.horarios}</p>}
        <BotonOpiniones atractivo={a} destinoSlug={destinoSlug} />
        <div className="est-pie">
          {a.accesibilidad.length > 0 && (
            <ul className="acc-iconos" aria-label="Accesibilidad">
              {a.accesibilidad.map((clave) => {
                const t = accesibilidad[clave];
                return (
                  <li key={clave} title={t?.nombre}>
                    {t?.icono ? <img src={t.icono} alt={t.nombre} /> : <span>{t?.nombre}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="est-acciones">
            <a className="accion" href={mapsUrl(a.nombre, destino)} target="_blank" rel="noreferrer" aria-label={`Ver ${a.nombre} en el mapa`}>
              <IconoPin />
            </a>
            {a.telefono && (
              <button className="accion" onClick={() => onLlamar(a)} aria-label={`Llamar a ${a.nombre}`}>
                <IconoTel />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

// Plantilla "lugar": cascadas, senderos, rutas
function Lugar({ a, destino, destinoSlug }) {
  return (
    <article className="lugar">
      <h3>{a.nombre}</h3>
      <p className="lugar-desc">{a.descripcion}</p>
      <p className="centrado"><BotonOpiniones atractivo={a} destinoSlug={destinoSlug} /></p>
      <div className="lugar-imagenes">
        {a.imagenes.map((img) => (
          <Foto key={img.url} img={img} />
        ))}
      </div>
      <div className="lugar-info">
        <Caja titulo="Ubicación" icono="📍">
          {a.ubicacion && (
            <>
              <p className="pre">{a.ubicacion}</p>
              <a className="ver-mapa" href={mapsUrl(a.nombre, destino)} target="_blank" rel="noreferrer">Ver en el mapa</a>
            </>
          )}
        </Caja>
        <Caja titulo="Tipo de Camino" icono="🥾">{a.tipo_camino}</Caja>
        <Caja titulo="Recomendaciones" icono="🎒">{a.recomendaciones}</Caja>
      </div>
    </article>
  );
}

// Columna de la plantilla "ficha"
function ColumnaFicha({ a, conTitulo = true, campos, destinoSlug }) {
  return (
    <div className="duo-col">
      {conTitulo && <h3>{a.nombre}</h3>}
      <p className="centrado"><BotonOpiniones atractivo={a} destinoSlug={destinoSlug} /></p>
      {a.imagenes.slice(0, 1).map((img) => (
        <Foto key={img.url} img={img} />
      ))}
      {campos.map(([titulo, valor]) => (
        <Caja key={titulo} titulo={titulo}>{valor}</Caja>
      ))}
    </div>
  );
}

const camposCompletos = (a) => [
  ["Descripción", a.descripcion],
  ["Ubicación", a.ubicacion],
  ["Actividades", a.actividades],
  ["Fecha", a.fecha_evento],
];

// Plantilla "ficha": cultura, festividades. Dos atractivos por recuadro;
// si un atractivo tiene 2 fotos ocupa el recuadro completo.
function Fichas({ atractivos, etiqueta, destinoSlug }) {
  const grupos = [];
  for (const a of atractivos) {
    const ultimo = grupos[grupos.length - 1];
    const ancho = a.imagenes.length > 1;
    if (!ancho && ultimo && ultimo.length === 1 && ultimo[0].imagenes.length <= 1 && !a.encabezado) ultimo.push(a);
    else grupos.push([a]);
  }

  return grupos.map((g, i) => {
    const num = String(i + 1).padStart(2, "0");
    const encabezado = g[0].encabezado;
    const a = g[0];
    const unico = g.length === 1 && a.imagenes.length > 1;
    return (
      <div key={a.id_atractivo}>
        {encabezado && <h2 className="titulo-seccion">{encabezado}</h2>}
        <article className={`duo ${unico ? "duo-unico" : ""}`}>
          <p className="duo-etiqueta">{num} / {etiqueta}</p>
          {unico ? (
            <>
              <h3 className="duo-titulo-unico">{a.nombre}</h3>
              <p className="centrado"><BotonOpiniones atractivo={a} destinoSlug={destinoSlug} /></p>
              <div className="duo-cols">
                <div className="duo-col">
                  <Foto img={a.imagenes[0]} />
                  <Caja titulo="Descripción">{a.descripcion}</Caja>
                  <Caja titulo="Ubicación">{a.ubicacion}</Caja>
                </div>
                <div className="duo-col">
                  <Foto img={a.imagenes[1]} />
                  <Caja titulo="Actividades">{a.actividades}</Caja>
                  <Caja titulo="Fecha">{a.fecha_evento}</Caja>
                </div>
              </div>
            </>
          ) : (
            <div className="duo-cols">
              {g.map((x) => (
                <ColumnaFicha key={x.id_atractivo} a={x} campos={camposCompletos(x)} destinoSlug={destinoSlug} />
              ))}
            </div>
          )}
        </article>
      </div>
    );
  });
}

function Atractivos({ plantilla, atractivos, etiqueta, accesibilidad, destino, destinoSlug }) {
  const [llamar, setLlamar] = useState(null);

  let contenido;
  if (plantilla === "ficha") {
    contenido = <Fichas atractivos={atractivos} etiqueta={etiqueta} destinoSlug={destinoSlug} />;
  } else {
    contenido = atractivos.map((a) => (
      <div key={a.id_atractivo}>
        {a.encabezado && <h2 className="titulo-seccion">{a.encabezado}</h2>}
        {plantilla === "lugar" ? (
          <Lugar a={a} destino={destino} destinoSlug={destinoSlug} />
        ) : (
          <Tarjeta a={a} accesibilidad={accesibilidad} destino={destino} destinoSlug={destinoSlug} onLlamar={setLlamar} />
        )}
      </div>
    ));
  }

  return (
    <>
      {contenido}
      {llamar && <ModalTelefono lugar={llamar.nombre} numero={llamar.telefono} ciudad={destino} onClose={() => setLlamar(null)} />}
    </>
  );
}

export default Atractivos;
