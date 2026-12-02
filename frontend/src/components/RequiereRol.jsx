import { Navigate, useLocation } from "react-router-dom";
import { useSesion } from "../context/Sesion";

// Protege una página: sin sesión manda al login; con otro rol muestra un aviso
function RequiereRol({ rol, children }) {
  const { usuario, cargando } = useSesion();
  const { pathname } = useLocation();
  if (cargando) return null;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: pathname }} />;
  if (usuario.rol !== rol) {
    return (
      <div className="contenedor estado-carga" role="alert">
        <p>Esta sección es solo para cuentas de {rol}.</p>
      </div>
    );
  }
  return children;
}

export default RequiereRol;
