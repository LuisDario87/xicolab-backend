import { useEffect, useRef } from "react";
import logo from "../assets/logo-header.png";
import { TELEFONO_GENERAL } from "../data/sitio";

function ModalTelefono({ lugar, numero = TELEFONO_GENERAL, ciudad = "Xicotepec de Juárez", onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.focus();
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="modal-fondo" onClick={onClose}>
      <div className="modal-telefono" role="dialog" aria-modal="true" aria-labelledby="tel-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <img src={logo} alt="XplorA" />
          <button onClick={onClose} aria-label="Cerrar" ref={ref}>×</button>
        </div>
        <h2 id="tel-titulo">Atención a cliente</h2>
        {lugar && <p className="modal-lugar">{lugar}</p>}
        <p className="modal-ciudad">{ciudad}</p>
        <a className="modal-numero" href={`tel:+52${numero.replace(/\D/g, "")}`}>
          <span aria-hidden="true">☏</span> {numero}
        </a>
      </div>
    </div>
  );
}

export default ModalTelefono;
