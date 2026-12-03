import { useState } from "react";
import { Link } from "react-router-dom";
import { enviar } from "../api";
import logo from "../assets/logo-footer.png";

// "¿Olvidaste tu contraseña?": pide el correo y el servidor manda un enlace para crear una nueva
function Olvide() {
  const [estado, setEstado] = useState({ enviando: false, error: "", listo: "" });

  const enviarForm = async (e) => {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    setEstado({ enviando: true, error: "", listo: "" });
    try {
      const r = await enviar("/api/v1/auth/olvide", { email });
      setEstado({ enviando: false, error: "", listo: r.mensaje });
    } catch (err) {
      setEstado({ enviando: false, error: err.message, listo: "" });
    }
  };

  return (
    <div className="pagina-cuenta">
      <div className="tarjeta-cuenta">
        <img src={logo} alt="XplorA" className="cuenta-logo" />
        <h1 className="cuenta-titulo">¿Olvidaste tu contraseña?</h1>
        {estado.listo ? (
          <>
            <p className="form-ok" role="status">{estado.listo}</p>
            <p className="cuenta-nota">El enlace dura 30 minutos y sirve una sola vez.</p>
          </>
        ) : (
          <form className="formulario" onSubmit={enviarForm}>
            <p>Escribe el correo de tu cuenta y te mandaremos un enlace para crear una contraseña nueva.</p>
            <label>
              Correo electrónico
              <input name="email" type="email" autoComplete="email" required maxLength={150} />
            </label>
            {estado.error && <p className="form-error" role="alert">{estado.error}</p>}
            <button className="boton-principal" disabled={estado.enviando}>{estado.enviando ? "Enviando…" : "Enviar enlace"}</button>
          </form>
        )}
        <p className="cuenta-nota">
          <Link to="/login">Volver a iniciar sesión</Link>
        </p>
      </div>
    </div>
  );
}

export default Olvide;
