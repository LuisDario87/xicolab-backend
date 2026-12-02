import { Navigate, useLocation } from "react-router-dom";
import { inicioPorRol, useSesion } from "../context/Sesion";

// Protege una página: sin sesión manda al login; con otro rol lo lleva a la página que le corresponde
function RequiereRol({ rol, children }) {
  const { usuario, cargando } = useSesion();
  const { pathname } = useLocation();
  if (cargando) return null;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: pathname }} />;
  if (usuario.rol !== rol) return <Navigate to={inicioPorRol(usuario.rol)} replace />;
  return children;
}

export default RequiereRol;
