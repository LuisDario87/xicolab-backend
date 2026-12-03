import { useEffect, useState } from "react";

// Nombre del bundle que esta pestaña tiene cargado (ej. "index-CJUyosfW.js").
// En desarrollo (npm run dev) no existe y el aviso no se usa.
const versionActual = () =>
  document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute("src")?.split("/").pop() || null;

const CADA_MS = 60 * 1000; // cada minuto (y al volver a la app)

// Le pide al service worker que reemplace la copia guardada por la versión nueva y luego recarga.
// Sin esto, con red lenta el recargado podía volver a mostrar la versión vieja guardada.
async function actualizar() {
  try {
    const sw = navigator.serviceWorker;
    const reg = await sw?.getRegistration();
    await reg?.update().catch(() => {}); // por si también cambió el service worker
    if (sw?.controller) {
      await new Promise((listo) => {
        const canal = new MessageChannel();
        canal.port1.onmessage = listo;
        sw.addEventListener("controllerchange", listo, { once: true }); // llegó un service worker nuevo: ya trae todo fresco
        sw.controller.postMessage("actualizar", [canal.port2]);
        setTimeout(listo, 6000);
      });
    }
  } catch {
    /* si algo falla, se recarga igual */
  }
  window.location.reload();
}

// Muestra "Hay una nueva versión" cuando el servidor tiene una compilación más nueva que la cargada
function AvisoActualizacion() {
  const [hayNueva, setHayNueva] = useState(false);
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    const actual = versionActual();
    if (!actual) return;
    let vivo = true;
    const revisar = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const r = await fetch("/api/v1/version", { cache: "no-store" });
        const { version } = await r.json();
        if (vivo && version && version !== actual) setHayNueva(true);
      } catch {
        /* sin conexión: se revisa después */
      }
    };
    revisar();
    const intervalo = setInterval(revisar, CADA_MS);
    document.addEventListener("visibilitychange", revisar);
    return () => {
      vivo = false;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", revisar);
    };
  }, []);

  if (!hayNueva) return null;
  return (
    <div className="aviso-actualizacion" role="status">
      <span>Hay una nueva versión de XplorA.</span>
      <button
        onClick={() => {
          setActualizando(true);
          actualizar();
        }}
        disabled={actualizando}
      >
        {actualizando ? "Actualizando…" : "Actualizar"}
      </button>
      <button className="cerrar" onClick={() => setHayNueva(false)} aria-label="Cerrar aviso">×</button>
    </div>
  );
}

export default AvisoActualizacion;
