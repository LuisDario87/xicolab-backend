import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import logo from "../assets/logo-header.png";
import audio from "../assets/audio.png";
import lectura from "../assets/lectura.png";
import accesibilidad from "../assets/accesibilidad.png";
import { usePreferencias } from "../context/Preferencias";
import MenuOverlay from "./MenuOverlay";
import PanelAccesibilidad from "./PanelAccesibilidad";

function Header() {
  const { prefs, set, oscuro, leyendo, leerPagina, detenerLectura } = usePreferencias();
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(false);
  const { pathname } = useLocation();
  const [rutaPrevia, setRutaPrevia] = useState(pathname);

  // Al cambiar de página: cerrar menús
  if (pathname !== rutaPrevia) {
    setRutaPrevia(pathname);
    setMenu(false);
    setPanel(false);
  }

  // ...y detener la lectura en voz alta (sistema externo)
  useEffect(() => {
    detenerLectura();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <header className="header">
        <Link to="/" aria-label="XplorA, ir al inicio">
          <img src={logo} alt="XplorA" className="header-logo" />
        </Link>

        <nav className="header-options" aria-label="Herramientas">
          <button
            className={`icon-btn ${leyendo ? "activo" : ""}`}
            onClick={leerPagina}
            aria-pressed={leyendo}
            title={leyendo ? "Detener lectura en voz alta" : "Leer la página en voz alta"}
          >
            <img src={audio} alt="" />
            <span className="sr-only">Lectura en voz alta</span>
          </button>
          <button
            className={`icon-btn ${prefs.lectura ? "activo" : ""}`}
            onClick={() => set("lectura", (v) => !v)}
            aria-pressed={prefs.lectura}
            title="Modo lectura fácil"
          >
            <img src={lectura} alt="" />
            <span className="sr-only">Modo lectura fácil</span>
          </button>
          <button
            className={`icon-btn ${panel ? "activo" : ""}`}
            onClick={() => setPanel((v) => !v)}
            aria-expanded={panel}
            aria-controls="panel-accesibilidad"
            title="Opciones de accesibilidad"
          >
            <img src={accesibilidad} alt="" />
            <span className="sr-only">Opciones de accesibilidad</span>
          </button>

          <button className="user-button" type="button" title="Próximamente">
            Usuario
          </button>

          <button
            className={`theme-switch ${oscuro ? "on" : ""}`}
            role="switch"
            aria-checked={oscuro}
            onClick={() => set("tema", oscuro ? "claro" : "oscuro")}
            title={oscuro ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
          >
            <span className="theme-knob" aria-hidden="true">{oscuro ? "☾" : "☀"}</span>
            <span className="sr-only">Tema oscuro</span>
          </button>

          <button className="menu-btn" onClick={() => setMenu(true)} aria-label="Abrir menú" aria-expanded={menu}>
            <span /><span /><span />
          </button>
        </nav>
      </header>

      {panel && <PanelAccesibilidad onClose={() => setPanel(false)} />}
      {menu && <MenuOverlay onClose={() => setMenu(false)} />}
    </>
  );
}

export default Header;
