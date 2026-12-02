import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { enviar, leer } from "../api";

const SesionCtx = createContext(null);

// Sesión del usuario: la cookie la maneja el servidor; aquí solo guardamos quién es
export function SesionProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    leer("/api/v1/auth/yo")
      .then(setUsuario)
      .catch(() => setUsuario(null)) // sin conexión: se trata como sesión cerrada
      .finally(() => setCargando(false));
  }, []);

  const entrar = useCallback(async (email, password) => {
    const u = await enviar("/api/v1/auth/login", { email, password });
    setUsuario(u);
    return u;
  }, []);

  const registrar = useCallback(async (datos) => {
    const u = await enviar("/api/v1/auth/registro", datos);
    setUsuario(u);
    return u;
  }, []);

  const salir = useCallback(async () => {
    await enviar("/api/v1/auth/logout").catch(() => {});
    setUsuario(null);
  }, []);

  return <SesionCtx.Provider value={{ usuario, cargando, entrar, registrar, salir }}>{children}</SesionCtx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSesion = () => useContext(SesionCtx);

// A dónde lleva cada rol después de iniciar sesión
// eslint-disable-next-line react-refresh/only-export-components
export const inicioPorRol = (rol) => (rol === "desarrollador" ? "/desarrollador" : rol === "prestador" ? "/prestador" : "/");

// Páginas que solo puede abrir un rol
const SOLO_PARA = { "/desarrollador": "desarrollador", "/prestador": "prestador" };

// A dónde ir después de iniciar sesión: la página que se intentaba abrir, solo si ese rol puede verla
// eslint-disable-next-line react-refresh/only-export-components
export const destinoTrasLogin = (desde, rol) => {
  if (!desde || desde.startsWith("/login")) return inicioPorRol(rol);
  const requerido = Object.entries(SOLO_PARA).find(([ruta]) => desde.startsWith(ruta))?.[1];
  return requerido && requerido !== rol ? inicioPorRol(rol) : desde;
};
