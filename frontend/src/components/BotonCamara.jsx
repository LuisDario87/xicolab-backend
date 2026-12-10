import { useEffect, useRef, useState } from "react";

/**
 * Botón "Tomar foto" que funciona en cualquier dispositivo:
 * - Teléfono o tableta (pantalla táctil): abre la cámara del sistema (input con capture),
 *   que da la mejor calidad y deja usar el flash, el zoom, etc.
 * - Computadora: abre una ventana con la cámara web (getUserMedia) y un botón para disparar.
 *   Si hay varias cámaras (por ejemplo la del teléfono conectada por Enlace Móvil de Windows),
 *   se puede elegir cuál usar y la elección se recuerda.
 * onFoto(File) recibe la foto como si se hubiera elegido un archivo JPG.
 */
const esTactil = () => window.matchMedia?.("(pointer: coarse)").matches;
const CAMARA_GUARDADA = "xplora-camara";

function BotonCamara({ onFoto, onError }) {
  const entrada = useRef(null);
  const ventana = useRef(null);
  const video = useRef(null);
  const [flujo, setFlujo] = useState(null);
  const [camaras, setCamaras] = useState([]);
  const [camara, setCamara] = useState("");

  // Apaga la cámara al cerrar la ventana, cambiar de cámara o salir de la página
  useEffect(() => () => flujo?.getTracks().forEach((t) => t.stop()), [flujo]);

  // Enciende una cámara: la elegida (si existe) o la que el navegador dé por defecto
  const encender = async (id) => {
    const video_ = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    try {
      return await navigator.mediaDevices.getUserMedia({ video: id ? { ...video_, deviceId: { exact: id } } : video_, audio: false });
    } catch (err) {
      if (!id) throw err;
      return navigator.mediaDevices.getUserMedia({ video: video_, audio: false }); // la guardada ya no está
    }
  };

  const mostrar = async (s) => {
    setFlujo(s);
    if (video.current) video.current.srcObject = s;
    const id = s.getVideoTracks()[0]?.getSettings().deviceId || "";
    setCamara(id);
    // Los nombres de las cámaras solo se pueden leer después de dar permiso
    const dispositivos = await navigator.mediaDevices.enumerateDevices();
    setCamaras(dispositivos.filter((d) => d.kind === "videoinput").map((d, i) => ({ id: d.deviceId, nombre: d.label || `Cámara ${i + 1}` })));
  };

  const abrir = async () => {
    onError?.("");
    if (esTactil() || !navigator.mediaDevices?.getUserMedia) {
      entrada.current.click();
      return;
    }
    try {
      const s = await encender(localStorage.getItem(CAMARA_GUARDADA));
      ventana.current.showModal();
      await mostrar(s);
    } catch (err) {
      onError?.(
        err?.name === "NotAllowedError"
          ? "No diste permiso para usar la cámara. Actívalo en el candado de la barra de direcciones, o elige una imagen."
          : "No se encontró una cámara en este dispositivo. Elige una imagen guardada."
      );
    }
  };

  const cambiarCamara = async (id) => {
    flujo?.getTracks().forEach((t) => t.stop());
    localStorage.setItem(CAMARA_GUARDADA, id);
    try {
      await mostrar(await encender(id));
    } catch {
      onError?.("No se pudo usar esa cámara. Prueba con otra.");
    }
  };

  const cerrar = () => {
    flujo?.getTracks().forEach((t) => t.stop());
    setFlujo(null);
    ventana.current?.close();
  };

  const disparar = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const lienzo = document.createElement("canvas");
    lienzo.width = v.videoWidth;
    lienzo.height = v.videoHeight;
    lienzo.getContext("2d").drawImage(v, 0, 0);
    lienzo.toBlob(
      (blob) => {
        if (blob) onFoto(new File([blob], `foto-${Date.now()}.jpg`, { type: "image/jpeg" }));
        cerrar();
      },
      "image/jpeg",
      0.9
    );
  };

  return (
    <>
      <button type="button" className="boton-secundario" onClick={abrir}>
        <span aria-hidden="true">📷 </span>Tomar foto
      </button>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = "";
          if (archivo) onFoto(archivo);
        }}
      />
      <dialog ref={ventana} className="ventana-camara" aria-labelledby="titulo-camara" onCancel={cerrar}>
        <h2 id="titulo-camara">Tomar foto</h2>
        {camaras.length > 1 && (
          <label className="camara-elegir">
            Cámara
            <select value={camara} onChange={(e) => cambiarCamara(e.target.value)}>
              {camaras.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </label>
        )}
        <video ref={video} autoPlay playsInline muted aria-label="Vista de la cámara" />
        <div className="propuesta-acciones">
          <button type="button" className="boton-principal" onClick={disparar}>
            Capturar
          </button>
          <button type="button" className="boton-secundario" onClick={cerrar}>
            Cancelar
          </button>
        </div>
      </dialog>
    </>
  );
}

export default BotonCamara;
