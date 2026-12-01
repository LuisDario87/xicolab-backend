import { useEffect, useRef } from "react";
import { usePreferencias } from "../context/Preferencias";

function Opcion({ id, label, checked, onChange }) {
  return (
    <label className="acc-opcion" htmlFor={id}>
      <span>{label}</span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function PanelAccesibilidad({ onClose }) {
  const { prefs, set, reset } = usePreferencias();
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.focus();
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const escala = (d) => set("escala", (v) => Math.min(1.5, Math.max(0.9, Math.round((v + d) * 10) / 10)));

  return (
    <div id="panel-accesibilidad" className="acc-panel" role="dialog" aria-label="Opciones de accesibilidad" tabIndex={-1} ref={ref}>
      <div className="acc-head">
        <h2>Accesibilidad</h2>
        <button onClick={onClose} aria-label="Cerrar opciones de accesibilidad" className="cerrar">×</button>
      </div>

      <div className="acc-escala" role="group" aria-label="Tamaño del texto">
        <span>Tamaño del texto</span>
        <div>
          <button onClick={() => escala(-0.1)} aria-label="Reducir texto">A−</button>
          <output aria-live="polite">{Math.round(prefs.escala * 100)}%</output>
          <button onClick={() => escala(0.1)} aria-label="Aumentar texto">A+</button>
        </div>
      </div>

      <Opcion id="acc-contraste" label="Alto contraste" checked={prefs.contraste} onChange={(v) => set("contraste", v)} />
      <Opcion id="acc-lectura" label="Lectura fácil (más espacio)" checked={prefs.lectura} onChange={(v) => set("lectura", v)} />
      <Opcion id="acc-enlaces" label="Subrayar enlaces" checked={prefs.subrayar} onChange={(v) => set("subrayar", v)} />
      <Opcion id="acc-anim" label="Reducir animaciones" checked={prefs.sinAnimaciones} onChange={(v) => set("sinAnimaciones", v)} />

      <button className="acc-reset" onClick={reset}>Restablecer</button>
    </div>
  );
}

export default PanelAccesibilidad;
