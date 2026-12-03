import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSesion } from "../context/Sesion";

const ROL = { usuario: "Usuario", prestador: "Prestador de servicios", administrador: "Administrador" };

// Botón "Usuario" del encabezado: lleva al login o, con sesión, abre un menú según el rol
function MenuUsuario() {
  const { usuario, cargando, salir } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  const navegar = useNavigate();

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => !ref.current?.contains(e.target) && setAbierto(false);
    const esc = (e) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  if (cargando || !usuario) {
    return (
      <Link to="/login" className="user-button">
        Usuario
      </Link>
    );
  }

  const primerNombre = usuario.nombre.split(" ")[0];
  // Primero se sale del panel (al inicio) y luego se cierra la sesión;
  // así el login no "recuerda" el panel para la siguiente cuenta que entre
  const cerrar = async () => {
    setAbierto(false);
    navegar("/", { replace: true });
    await salir();
  };

  return (
    <div className="menu-usuario" ref={ref}>
      <button className="user-button" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        {primerNombre} <span aria-hidden="true">▾</span>
      </button>
      {abierto && (
        <div className="menu-usuario-lista" role="menu">
          <p className="menu-usuario-quien">
            <strong>{usuario.nombre}</strong>
            <span>{ROL[usuario.rol]}</span>
          </p>
          {usuario.rol === "administrador" && (
            <Link role="menuitem" to="/administrador" className="boton-rol administrador" onClick={() => setAbierto(false)}>
              🛠️ Panel de administrador
            </Link>
          )}
          {usuario.rol === "prestador" && (
            <Link role="menuitem" to="/prestador" className="boton-rol prestador" onClick={() => setAbierto(false)}>
              💡 Proponer mi negocio
            </Link>
          )}
          <Link role="menuitem" to="/cuenta" className="boton-salir" onClick={() => setAbierto(false)}>
            👤 Mi cuenta
          </Link>
          <button role="menuitem" className="boton-salir" onClick={cerrar}>
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

export default MenuUsuario;
