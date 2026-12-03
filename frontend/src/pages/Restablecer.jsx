import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { enviar, leer } from "../api";
import CampoContrasena from "../components/CampoContrasena";
import logo from "../assets/logo-footer.png";

// Página a la que lleva el enlace del correo: crear una contraseña nueva
function Restablecer() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [valido, setValido] = useState(null); // null = revisando
  const [estado, setEstado] = useState({ enviando: false, error: "", listo: false });

  useEffect(() => {
    let vigente = true;
    if (!token) {
      Promise.resolve().then(() => vigente && setValido(false));
      return () => {
        vigente = false;
      };
    }
    leer(`/api/v1/auth/restablecer/${encodeURIComponent(token)}`).then(
      (r) => vigente && setValido(r.valido),
      () => vigente && setValido(false)
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  const guardar = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("confirmar")) return setEstado({ enviando: false, error: "Las contraseñas no coinciden.", listo: false });
    setEstado({ enviando: true, error: "", listo: false });
    try {
      await enviar("/api/v1/auth/restablecer", { token, password: f.get("password") });
      setEstado({ enviando: false, error: "", listo: true });
    } catch (err) {
      setEstado({ enviando: false, error: err.message, listo: false });
    }
  };

  return (
    <div className="pagina-cuenta">
      <div className="tarjeta-cuenta">
        <img src={logo} alt="XplorA" className="cuenta-logo" />
        <h1 className="cuenta-titulo">Crea una contraseña nueva</h1>
        {estado.listo ? (
          <>
            <p className="form-ok" role="status">¡Listo! Tu contraseña se cambió. Por seguridad cerramos tu sesión en todos tus dispositivos.</p>
            <Link to="/login" className="boton-principal boton-bloque">Iniciar sesión</Link>
          </>
        ) : valido === null ? (
          <p role="status">Revisando el enlace…</p>
        ) : !valido ? (
          <>
            <p className="form-error" role="alert">Este enlace ya no es válido: venció o ya se usó.</p>
            <Link to="/olvide" className="boton-principal boton-bloque">Pedir un enlace nuevo</Link>
          </>
        ) : (
          <form className="formulario" onSubmit={guardar}>
            <CampoContrasena etiqueta="Contraseña nueva" name="password" autoComplete="new-password" required minLength={8} maxLength={72} />
            <CampoContrasena etiqueta="Repite la contraseña" name="confirmar" autoComplete="new-password" required maxLength={72} />
            <small>Mínimo 8 caracteres.</small>
            {estado.error && <p className="form-error" role="alert">{estado.error}</p>}
            <button className="boton-principal" disabled={estado.enviando}>{estado.enviando ? "Guardando…" : "Guardar contraseña"}</button>
          </form>
        )}
      </div>
    </div>
  );
}

export default Restablecer;
