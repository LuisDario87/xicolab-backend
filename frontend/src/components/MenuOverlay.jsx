import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import logo from "../assets/logo-footer.png";
import RedesSociales from "./RedesSociales";

function MenuOverlay({ onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.focus();
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="menu-overlay" role="dialog" aria-modal="true" aria-label="Menú principal" onClick={onClose}>
      <div className="menu-inner" onClick={(e) => e.stopPropagation()}>
        <button className="menu-cerrar" onClick={onClose} aria-label="Cerrar menú" ref={ref}>×</button>
        <img src={logo} alt="XplorA" className="menu-logo" />
        <nav className="menu-links" aria-label="Secciones">
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/estados">Estados</NavLink>
          <NavLink to="/acerca">Acerca de</NavLink>
        </nav>
        <div className="menu-redes">
          <p>Síguenos</p>
          <RedesSociales />
        </div>
      </div>
    </div>
  );
}

export default MenuOverlay;
