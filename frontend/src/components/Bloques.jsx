import { useState } from "react";
import { ACCESIBILIDAD, mapsUrl } from "../data/sitio";
import ModalTelefono from "./ModalTelefono";

// Tarjeta horizontal: restaurantes, cafeterías, hospedaje, transporte...
function Establecimiento({ b, onLlamar }) {
  const nivel = b.access.length / 4;
  return (
    <article className="establecimiento">
      <div className="est-imagen">
        <img src={b.image} alt="" loading="lazy" />
        {b.access.length > 0 && (
          <div className="medidor" role="img" aria-label={`Nivel de accesibilidad: ${b.access.length} de 4`}>
            <span style={{ width: `${nivel * 100}%` }} />
          </div>
        )}
      </div>
      <div className="est-texto">
        <h3>{b.title}</h3>
        <p className="pre">{b.desc}</p>
        <div className="est-pie">
          {b.access.length > 0 && (
            <ul className="acc-iconos" aria-label="Accesibilidad">
              {b.access.map((a) => (
                <li key={a} title={ACCESIBILIDAD[a].texto}>
                  <img src={ACCESIBILIDAD[a].icono} alt={ACCESIBILIDAD[a].texto} />
                </li>
              ))}
            </ul>
          )}
          <div className="est-acciones">
            {b.map && (
              <a className="accion" href={mapsUrl(b.title)} target="_blank" rel="noreferrer" aria-label={`Ver ${b.title} en el mapa`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" /></svg>
              </a>
            )}
            {b.phone && (
              <button className="accion" onClick={() => onLlamar(b.title)} aria-label={`Llamar a ${b.title}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

const ICONO_INFO = { Ubicación: "📍", "Tipo de Camino": "🥾", Recomendaciones: "🎒" };

// Lugar natural: cascadas, senderos, rutas
function Lugar({ b }) {
  return (
    <article className="lugar">
      <h3>{b.title}</h3>
      <p className="lugar-desc">{b.desc}</p>
      <div className="lugar-imagenes">
        {b.images.map((src) => (
          <img key={src} src={src} alt="" loading="lazy" />
        ))}
      </div>
      <div className="lugar-info">
        {b.info.map((i) => (
          <div key={i.label} className="info-caja">
            <h4>
              <span aria-hidden="true">{ICONO_INFO[i.label] ?? "•"}</span> {i.label}
            </h4>
            <p className="pre">{i.value}</p>
            {i.label === "Ubicación" && b.map && (
              <a className="ver-mapa" href={mapsUrl(b.title)} target="_blank" rel="noreferrer">
                Ver en el mapa
              </a>
            )}
          </div>
        ))}
      </div>
    </article>
  );
}

// Bloque de dos columnas: cultura, festividades
function Duo({ b }) {
  const titulos = b.cols.filter((c) => c.title);
  const unico = titulos.length === 1;
  return (
    <article className={`duo ${unico ? "duo-unico" : ""}`}>
      <p className="duo-etiqueta">{b.label}</p>
      {unico && <h3 className="duo-titulo-unico">{titulos[0].title}</h3>}
      <div className="duo-cols">
        {b.cols
          .filter((c) => c.title || c.images.length || c.fields.length)
          .map((c, k) => (
            <div className="duo-col" key={k}>
              {!unico && c.title && <h3>{c.title}</h3>}
              {c.images.map((src) => (
                <img key={src} src={src} alt="" loading="lazy" />
              ))}
              {c.fields.map((f, j) => (
                <div className="info-caja" key={j}>
                  {f.label && <h4>{f.label}</h4>}
                  <p className="pre">{f.value}</p>
                </div>
              ))}
            </div>
          ))}
      </div>
    </article>
  );
}

function Galeria({ b }) {
  return (
    <div className="galeria">
      {b.images.map((src) => (
        <img key={src} src={src} alt="" loading="lazy" />
      ))}
    </div>
  );
}

function Bloques({ bloques }) {
  const [llamar, setLlamar] = useState(null);
  return (
    <>
      {bloques.map((b, i) => {
        switch (b.type) {
          case "card":
            return <Establecimiento key={i} b={b} onLlamar={setLlamar} />;
          case "place":
            return <Lugar key={i} b={b} />;
          case "duo":
            return <Duo key={i} b={b} />;
          case "gallery":
            return <Galeria key={i} b={b} />;
          case "heading":
            return <h2 key={i} className="titulo-seccion">{b.text}</h2>;
          case "paragraph":
            return <p key={i} className="parrafo pre">{b.text}</p>;
          default:
            return null;
        }
      })}
      {llamar !== null && <ModalTelefono lugar={llamar} onClose={() => setLlamar(null)} />}
    </>
  );
}

export default Bloques;
