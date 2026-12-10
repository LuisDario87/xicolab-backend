import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
// Web Components nativos (Custom Elements): se registran antes de pintar la app
import "./webcomponents/xplora-estrellas";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Service worker: solo en producción para no interferir con la recarga en caliente de Vite.
// Se registra unos segundos después de cargar: al instalarse descarga toda la app para usarla
// sin conexión, y así esa descarga no compite con las fotos que el visitante está viendo.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  const registrar = () => navigator.serviceWorker.register("/sw.js").catch((err) => console.error("SW no registrado:", err));
  // Pide al service worker que ponga al día los datos guardados (pueblos, estados y lugares
  // nuevos). Él decide si toca: como máximo una vez cada 3 horas. No se pide en "ahorro de datos".
  const refrescarDatos = () => {
    if (navigator.onLine && !navigator.connection?.saveData) navigator.serviceWorker.controller?.postMessage("refrescar-datos");
  };
  window.addEventListener("online", refrescarDatos);
  window.addEventListener("load", () => {
    // Si ya estaba instalado (visitas siguientes), se registra de inmediato para buscar actualizaciones
    if (navigator.serviceWorker.controller) {
      registrar();
      setTimeout(refrescarDatos, 5000); // unos segundos después, para no competir con la página
      return;
    }
    setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(registrar, { timeout: 3000 }) : registrar()), 4000);
  });
}
