import { useEffect, useState } from "react";
import BotonCamara from "./BotonCamara";

const MAX_MB = 8;

/**
 * Elegir una foto con vista previa. Muestra la foto actual (si hay) hasta que se elija otra.
 * onArchivo(File | null) avisa del archivo elegido. Si quitable, ofrece "Quitar" (onQuitar).
 */
function SelectorFoto({ etiqueta, actual, onArchivo, onError, quitable = false, quitada = false, onQuitar, ayuda }) {
  const [vista, setVista] = useState(null);
  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);

  const elegir = (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    usar(archivo);
  };
  // Sirve igual para una imagen elegida o una foto recién tomada con la cámara
  const usar = (archivo) => {
    if (!archivo) return;
    if (!archivo.type.startsWith("image/") || archivo.type === "image/svg+xml" || archivo.size > MAX_MB * 1024 * 1024) {
      onError?.(`Elige una imagen JPG, PNG, WebP o GIF de máximo ${MAX_MB} MB.`);
      return;
    }
    setVista(URL.createObjectURL(archivo));
    onArchivo(archivo);
  };

  const mostrar = vista || (!quitada ? actual : null);
  return (
    <fieldset className="grupo-foto">
      <legend>{etiqueta}</legend>
      <div className="foto-campos">
        {mostrar ? <img src={mostrar} alt={`Vista previa: ${etiqueta}`} className="foto-vista" /> : <p className="propuesta-meta">Sin foto.</p>}
        {ayuda && <small>{ayuda}</small>}
        <div className="propuesta-acciones">
          <label className="foto-elegir">
            <span className="boton-secundario">{mostrar ? "Cambiar imagen" : "Elegir imagen"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={elegir} className="sr-only" />
          </label>
          <BotonCamara onFoto={usar} onError={onError} />
          {vista && (
            <button
              type="button"
              className="enlace"
              onClick={() => {
                setVista(null);
                onArchivo(null);
              }}
            >
              Deshacer cambio
            </button>
          )}
          {quitable && !vista && actual && !quitada && (
            <button type="button" className="enlace" onClick={onQuitar}>Quitar</button>
          )}
        </div>
      </div>
    </fieldset>
  );
}

export default SelectorFoto;
