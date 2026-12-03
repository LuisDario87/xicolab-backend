import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { enviar } from "../api";
import { useSesion } from "../context/Sesion";
import logo from "../assets/logo-footer.png";

// Página a la que lleva el enlace de "Confirma tu correo"
function Verificar() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { usuario, refrescar } = useSesion();
  const [estado, setEstado] = useState({ listo: false, error: "" });
  const enviado = useRef(false); // el enlace sirve una sola vez: no mandarlo dos veces

  useEffect(() => {
    if (enviado.current) return;
    enviado.current = true;
    const confirmar = token
      ? enviar("/api/v1/auth/verificar", { token })
      : Promise.reject(new Error("El enlace está incompleto. Ábrelo directo desde el correo."));
    confirmar.then(
      () => {
        setEstado({ listo: true, error: "" });
        refrescar();
      },
      (err) => setEstado({ listo: false, error: err.message })
    );
  }, [token, refrescar]);

  return (
    <div className="pagina-cuenta">
      <div className="tarjeta-cuenta">
        <img src={logo} alt="XplorA" className="cuenta-logo" />
        <h1 className="cuenta-titulo">Confirmar correo</h1>
        {estado.listo ? (
          <>
            <p className="form-ok" role="status">¡Listo! Tu correo quedó confirmado. Ya puedes publicar opiniones.</p>
            <Link to={usuario ? "/" : "/login"} className="boton-principal boton-bloque">
              {usuario ? "Explorar XplorA" : "Iniciar sesión"}
            </Link>
          </>
        ) : estado.error ? (
          <>
            <p className="form-error" role="alert">{estado.error}</p>
            <Link to={usuario ? "/cuenta" : "/login"} className="boton-principal boton-bloque">
              {usuario ? "Pedir otro enlace en Mi cuenta" : "Inicia sesión para pedir otro"}
            </Link>
          </>
        ) : (
          <p role="status">Confirmando tu correo…</p>
        )}
      </div>
    </div>
  );
}

export default Verificar;
