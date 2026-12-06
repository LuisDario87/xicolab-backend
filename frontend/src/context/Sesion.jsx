import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { enviar, leer, limpiarCacheSesion, precargar } from "../api";

const SesionCtx = createContext(null);

// Se recuerda QUIÉN inició sesión (nombre y rol, no la contraseña ni el token) para mostrar
// el menú y los paneles al instante al abrir la app. El servidor lo confirma en segundo plano.
const CLAVE = "xplora-usuario";
const recordado = () => {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) || "null");
  } catch {
    return null;
  }
};
const recordar = (u) => {
  try {
    if (u) localStorage.setItem(CLAVE, JSON.stringify({ id: u.id, nombre: u.nombre, rol: u.rol, email: u.email, verificado: u.verificado }));
    else localStorage.removeItem(CLAVE);
  } catch {
    /* almacenamiento no disponible */
  }
};

// Al iniciar sesión, los paneles descargan de una vez lo que van a necesitar
// (y lo guardan en el dispositivo, para poder usarlos sin conexión)
const precargarPara = (rol) => {
  if (rol === "administrador") {
    precargar("/api/v1/catalogo");
    precargar("/api/v1/administrador/propuestas");
    precargar("/api/v1/administrador/categorias");
    precargar("/api/v1/administrador/estados").then((estados) => {
      // Los pueblos de cada estado, para poder editarlos sin internet
      for (const e of estados || []) precargar(`/api/v1/administrador/destinos?id_estado=${e.id_estado}`);
    });
  } else if (rol === "prestador") {
    precargar("/api/v1/catalogo");
    precargar("/api/v1/prestador/propuestas");
  }
};

// Sesión del usuario: la cookie la maneja el servidor; aquí solo guardamos quién es
export function SesionProvider({ children }) {
  const [usuario, setUsuario] = useState(recordado);
  const [cargando, setCargando] = useState(() => !recordado());

  useEffect(() => {
    leer("/api/v1/auth/yo")
      .then((u) => {
        setUsuario(u);
        recordar(u);
        if (u) precargarPara(u.rol);
      })
      .catch(() => {
        /* sin conexión: se mantiene lo recordado */
      })
      .finally(() => setCargando(false));
  }, []);

  const iniciar = useCallback((u) => {
    limpiarCacheSesion();
    setUsuario(u);
    recordar(u);
    precargarPara(u.rol);
    return u;
  }, []);

  const entrar = useCallback(async (email, password) => iniciar(await enviar("/api/v1/auth/login", { email, password })), [iniciar]);
  const registrar = useCallback(async (datos) => iniciar(await enviar("/api/v1/auth/registro", datos)), [iniciar]);

  // Cambios en la propia cuenta (nombre, correo confirmado) sin volver a iniciar sesión
  const actualizar = useCallback((u) => {
    setUsuario(u);
    recordar(u);
  }, []);
  const refrescar = useCallback(async () => {
    const u = await leer("/api/v1/auth/yo").catch(() => undefined);
    if (u !== undefined) actualizar(u);
    return u;
  }, [actualizar]);

  const salir = useCallback(async () => {
    // Se cierra en la app al momento; el aviso al servidor va detrás
    setUsuario(null);
    recordar(null);
    limpiarCacheSesion();
    await enviar("/api/v1/auth/logout").catch(() => {});
  }, []);

  return <SesionCtx.Provider value={{ usuario, cargando, entrar, registrar, salir, actualizar, refrescar }}>{children}</SesionCtx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSesion = () => useContext(SesionCtx);

// A dónde lleva cada rol después de iniciar sesión
// eslint-disable-next-line react-refresh/only-export-components
export const inicioPorRol = (rol) => (rol === "administrador" ? "/administrador" : rol === "prestador" ? "/prestador" : "/");

// Páginas que solo puede abrir un rol
const SOLO_PARA = { "/administrador": "administrador", "/prestador": "prestador" };

// A dónde ir después de iniciar sesión: la página que se intentaba abrir, solo si ese rol puede verla
// eslint-disable-next-line react-refresh/only-export-components
export const destinoTrasLogin = (desde, rol) => {
  if (!desde || desde.startsWith("/login")) return inicioPorRol(rol);
  const requerido = Object.entries(SOLO_PARA).find(([ruta]) => desde.startsWith(ruta))?.[1];
  return requerido && requerido !== rol ? inicioPorRol(rol) : desde;
};
