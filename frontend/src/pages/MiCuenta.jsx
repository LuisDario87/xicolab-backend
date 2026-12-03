import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { enviar, olvidar } from "../api";
import { useSesion } from "../context/Sesion";
import CampoContrasena from "../components/CampoContrasena";

const ROL = { usuario: "Usuario", prestador: "Prestador de servicios", administrador: "Administrador" };

// "Mi cuenta": datos de la cuenta y opción de borrarla
function MiCuenta() {
  const { usuario, cargando, salir } = useSesion();
  const navegar = useNavigate();
  const [confirmo, setConfirmo] = useState(false);
  const [estado, setEstado] = useState({ enviando: false, error: "" });

  if (cargando) return null;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: "/cuenta" }} />;

  const borrar = async (e) => {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    if (!window.confirm("¿Seguro que quieres borrar tu cuenta? Esto NO se puede deshacer.")) return;
    setEstado({ enviando: true, error: "" });
    try {
      await enviar("/api/v1/auth/cuenta", { password }, "DELETE");
      olvidar(); // las opiniones públicas cambian
      await salir();
      navegar("/", { replace: true });
    } catch (err) {
      setEstado({ enviando: false, error: err.message });
    }
  };

  return (
    <div className="contenedor panel">
      <header className="panel-encabezado">
        <h1>Mi cuenta</h1>
      </header>

      <section className="panel-tarjeta">
        <dl className="propuesta-datos">
          <dt>Nombre</dt>
          <dd>{usuario.nombre}</dd>
          <dt>Correo</dt>
          <dd>{usuario.email}</dd>
          <dt>Tipo de cuenta</dt>
          <dd>{ROL[usuario.rol] || usuario.rol}</dd>
        </dl>
        <p className="propuesta-meta">¿Quieres cambiar tu contraseña? Cierra sesión y usa "¿Olvidaste tu contraseña?" en la página de inicio de sesión.</p>
      </section>

      <section className="panel-tarjeta zona-peligro">
        <h2>Borrar mi cuenta</h2>
        <p>Al borrar tu cuenta se eliminan de forma permanente:</p>
        <ul className="lista-simple">
          <li>Tu nombre, correo y contraseña.</li>
          <li>Todas tus opiniones y calificaciones.</li>
          {usuario.rol === "prestador" && <li>Tus propuestas de negocio y sus fotos (los negocios ya publicados se quedan en la app).</li>}
          {usuario.rol === "administrador" && <li>Tu acceso al panel (los lugares que agregaste se quedan en la app).</li>}
        </ul>
        <p>Te enviaremos un correo confirmando que se borró.</p>
        <form className="formulario" onSubmit={borrar}>
          <CampoContrasena etiqueta="Escribe tu contraseña para confirmar" name="password" autoComplete="current-password" required maxLength={72} />
          <label className="casilla">
            <input type="checkbox" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
            <span>Entiendo que esto no se puede deshacer.</span>
          </label>
          {estado.error && <p className="form-error" role="alert">{estado.error}</p>}
          <button className="boton-eliminar" disabled={!confirmo || estado.enviando}>{estado.enviando ? "Borrando…" : "Borrar mi cuenta"}</button>
        </form>
      </section>
    </div>
  );
}

export default MiCuenta;
