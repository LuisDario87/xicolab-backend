import { createContext, useContext, useEffect, useState } from "react";

const PrefCtx = createContext(null);

const DEFAULTS = {
  tema: "claro",
  escala: 1,
  contraste: false,
  lectura: false,
  subrayar: false,
  sinAnimaciones: false,
};

function cargar() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("xplora-prefs") || "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function PreferenciasProvider({ children }) {
  const [prefs, setPrefs] = useState(cargar);
  const [leyendo, setLeyendo] = useState(false);

  // Siempre inicia en modo claro; solo es oscuro si el usuario lo activa con el interruptor
  const oscuro = prefs.tema === "oscuro";

  useEffect(() => {
    try {
      localStorage.setItem("xplora-prefs", JSON.stringify(prefs));
    } catch {
      /* almacenamiento no disponible */
    }
    const html = document.documentElement;
    html.dataset.theme = oscuro ? "dark" : "light";
    html.style.fontSize = `${prefs.escala * 100}%`;
    html.classList.toggle("alto-contraste", prefs.contraste);
    html.classList.toggle("modo-lectura", prefs.lectura);
    html.classList.toggle("subrayar-enlaces", prefs.subrayar);
    html.classList.toggle("sin-animaciones", prefs.sinAnimaciones);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", oscuro ? "#000000" : "#8b3a0e");
  }, [prefs, oscuro]);

  const set = (k, v) => setPrefs((p) => ({ ...p, [k]: typeof v === "function" ? v(p[k]) : v }));

  // Lectura en voz alta del contenido principal (Web Speech API)
  const leerPagina = () => {
    const synth = window.speechSynthesis;
    if (!synth) {
      alert("Tu navegador no soporta lectura en voz alta.");
      return;
    }
    if (leyendo) {
      synth.cancel();
      setLeyendo(false);
      return;
    }
    const texto = document.querySelector("main")?.innerText ?? "";
    // Se divide en fragmentos porque algunos navegadores cortan textos largos
    const partes = texto.split(/(?<=[.!?\n])\s+/).filter((t) => t.trim());
    const voz = synth.getVoices().find((v) => v.lang.startsWith("es"));
    partes.forEach((t, i) => {
      const u = new SpeechSynthesisUtterance(t);
      u.lang = "es-MX";
      if (voz) u.voice = voz;
      if (i === partes.length - 1) u.onend = () => setLeyendo(false);
      synth.speak(u);
    });
    setLeyendo(true);
  };

  const detenerLectura = () => {
    window.speechSynthesis?.cancel();
    setLeyendo(false);
  };

  return (
    <PrefCtx.Provider value={{ prefs, set, oscuro, leyendo, leerPagina, detenerLectura, reset: () => setPrefs(DEFAULTS) }}>
      {children}
    </PrefCtx.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const usePreferencias = () => useContext(PrefCtx);
