import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { destinoTrasLogin, useSesion } from "../context/Sesion";
import logo from "../assets/logo-footer.png";
import CampoContrasena from "../components/CampoContrasena";

// Inicio de sesión y registro (usuario o prestador). Las cuentas de administrador se crean con un comando.
function Login() {
  const { usuario, cargando, entrar, registrar } = useSesion();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const { state } = useLocation();
  const [modo, setModo] = useState(params.get("registro") ? "registro" : "entrar");
  const [prestador, setPrestador] = useState(params.get("registro") === "prestador");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (cargando) return null;
  if (usuario && !enviando) return <Navigate to={destinoTrasLogin(state?.desde, usuario.rol)} replace />;

  const enviarFormulario = async (e) => {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    if (modo === "registro" && f.get("password") !== f.get("confirmar")) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setEnviando(true);
    try {
      const u =
        modo === "entrar"
          ? await entrar(f.get("email"), f.get("password"))
          : await registrar({ nombre: f.get("nombre"), email: f.get("email"), password: f.get("password"), prestador });
      navegar(destinoTrasLogin(state?.desde, u.rol), { replace: true });
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  const cambiar = (m) => {
    setModo(m);
    setError("");
  };

  return (
    <div className="pagina-cuenta">
      <div className="tarjeta-cuenta">
        <img src={logo} alt="XplorA" className="cuenta-logo" />

        <div className="cuenta-pestanas" role="tablist">
          <button role="tab" aria-selected={modo === "entrar"} className={modo === "entrar" ? "activa" : ""} onClick={() => cambiar("entrar")}>
            Iniciar sesión
          </button>
          <button role="tab" aria-selected={modo === "registro"} className={modo === "registro" ? "activa" : ""} onClick={() => cambiar("registro")}>
            Crear cuenta
          </button>
        </div>

        <form className="formulario" onSubmit={enviarFormulario} noValidate>
          {modo === "registro" && (
            <label>
              Nombre
              <input name="nombre" autoComplete="name" required minLength={2} maxLength={100} />
            </label>
          )}
          <label>
            Correo electrónico
            <input name="email" type="email" autoComplete="email" required maxLength={150} />
          </label>
          <CampoContrasena
            etiqueta="Contraseña"
            name="password"
            autoComplete={modo === "entrar" ? "current-password" : "new-password"}
            required
            minLength={modo === "registro" ? 8 : undefined}
            maxLength={72}
          />
          {modo === "registro" && (
            <>
              <CampoContrasena etiqueta="Repite la contraseña" name="confirmar" autoComplete="new-password" required maxLength={72} />
              <label className="casilla">
                <input type="checkbox" checked={prestador} onChange={(e) => setPrestador(e.target.checked)} />
                <span>
                  Soy <strong>prestador de servicios turísticos</strong> (restaurante, hotel, transporte, guía…) y quiero
                  proponer mi negocio.
                </span>
              </label>
            </>
          )}

          {modo === "registro" && (
            <small>
              Te enviaremos un correo para confirmar que es tuyo. Al crear tu cuenta aceptas el{" "}
              <Link to="/privacidad">aviso de privacidad</Link>.
            </small>
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="boton-principal" disabled={enviando}>
            {enviando ? "Un momento…" : modo === "entrar" ? "Entrar" : "Crear cuenta"}
          </button>
        </form>

        {modo === "entrar" && (
          <p className="cuenta-nota pequena">
            <Link to="/olvide">¿Olvidaste tu contraseña?</Link>
          </p>
        )}
        <p className="cuenta-nota">
          {modo === "entrar" ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
          <button className="enlace" onClick={() => cambiar(modo === "entrar" ? "registro" : "entrar")}>
            {modo === "entrar" ? "Crea una" : "Inicia sesión"}
          </button>
        </p>
        <p className="cuenta-nota pequena">
          <Link to="/">Volver al inicio</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
