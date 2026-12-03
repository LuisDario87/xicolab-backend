import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { enviar, olvidar } from "../api";
import { useSesion } from "../context/Sesion";
import CampoContrasena from "../components/CampoContrasena";
import AvisoCorreo from "../components/AvisoCorreo";

const ROL = { usuario: "Usuario", prestador: "Prestador de servicios", administrador: "Administrador" };
const LIBRE = { enviando: false, error: "", ok: "" };

// Formulario con su propio estado de "guardando / error / listo"
function useEnvio() {
  const [estado, setEstado] = useState(LIBRE);
  const correr = async (fn) => {
    setEstado({ ...LIBRE, enviando: true });
    try {
      const ok = await fn();
      setEstado({ ...LIBRE, ok: ok || "" });
      return true;
    } catch (err) {
      setEstado({ ...LIBRE, error: err.message });
      return false;
    }
  };
  return [estado, correr];
}

function Mensajes({ estado }) {
  return (
    <>
      {estado.error && <p className="form-error" role="alert">{estado.error}</p>}
      {estado.ok && <p className="form-ok" role="status">{estado.ok}</p>}
    </>
  );
}

// "Mi cuenta": datos, nombre, contraseña, correo y borrar la cuenta
function MiCuenta() {
  const { usuario, cargando, salir, actualizar } = useSesion();
  const navegar = useNavigate();
  const [confirmo, setConfirmo] = useState(false);
  const [nombre, setNombre] = useState(null); // null = sin editar
  const [envNombre, correrNombre] = useEnvio();
  const [envClave, correrClave] = useEnvio();
  const [envBorrar, correrBorrar] = useEnvio();

  if (cargando) return null;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: "/cuenta" }} />;

  const guardarNombre = (e) => {
    e.preventDefault();
    correrNombre(async () => {
      const u = await enviar("/api/v1/auth/perfil", { nombre }, "PUT");
      actualizar({ ...usuario, ...u });
      olvidar(); // las opiniones muestran el nombre
      setNombre(null);
      return "Listo: guardamos tu nombre.";
    });
  };

  const cambiarClave = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    correrClave(async () => {
      if (f.get("nueva") !== f.get("confirmar")) throw new Error("Las contraseñas nuevas no coinciden.");
      await enviar("/api/v1/auth/contrasena", { actual: f.get("actual"), nueva: f.get("nueva") }, "PUT");
      form.reset();
      return "Listo: cambiamos tu contraseña y cerramos tu sesión en los demás dispositivos. Te enviamos un correo de aviso.";
    });
  };

  const borrar = (e) => {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    if (!window.confirm("¿Seguro que quieres borrar tu cuenta? Esto NO se puede deshacer.")) return;
    correrBorrar(async () => {
      await enviar("/api/v1/auth/cuenta", { password }, "DELETE");
      olvidar(); // las opiniones públicas cambian
      await salir();
      navegar("/", { replace: true });
    });
  };

  return (
    <div className="contenedor panel">
      <header className="panel-encabezado">
        <h1>Mi cuenta</h1>
      </header>

      {usuario.verificado === false && (
        <section className="panel-tarjeta">
          <AvisoCorreo accion="publicar opiniones" />
        </section>
      )}

      <section className="panel-tarjeta">
        <h2>Mis datos</h2>
        <dl className="propuesta-datos">
          <dt>Nombre</dt>
          <dd>{usuario.nombre}</dd>
          <dt>Correo</dt>
          <dd>
            {usuario.email} {usuario.verificado !== false && <span className="etiqueta-ok">✓ Confirmado</span>}
          </dd>
          <dt>Tipo de cuenta</dt>
          <dd>{ROL[usuario.rol] || usuario.rol}</dd>
        </dl>
        {nombre === null ? (
          <>
            <Mensajes estado={envNombre} />
            <button type="button" className="boton-secundario" onClick={() => setNombre(usuario.nombre)}>Cambiar mi nombre</button>
          </>
        ) : (
          <form className="formulario" onSubmit={guardarNombre}>
            <label>
              Nombre
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" required minLength={2} maxLength={100} />
              <small>Es el nombre que aparece en tus opiniones.</small>
            </label>
            <Mensajes estado={envNombre} />
            <div className="propuesta-acciones">
              <button className="boton-principal" disabled={envNombre.enviando}>{envNombre.enviando ? "Guardando…" : "Guardar nombre"}</button>
              <button type="button" className="boton-secundario" onClick={() => setNombre(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </section>

      <section className="panel-tarjeta">
        <h2>Cambiar contraseña</h2>
        <form className="formulario" onSubmit={cambiarClave}>
          <CampoContrasena etiqueta="Contraseña actual" name="actual" autoComplete="current-password" required maxLength={72} />
          <CampoContrasena etiqueta="Contraseña nueva" name="nueva" autoComplete="new-password" required minLength={8} maxLength={72} />
          <CampoContrasena etiqueta="Repite la contraseña nueva" name="confirmar" autoComplete="new-password" required maxLength={72} />
          <small>Mínimo 8 caracteres. ¿No recuerdas la actual? Cierra sesión y usa <Link to="/olvide">"¿Olvidaste tu contraseña?"</Link>.</small>
          <Mensajes estado={envClave} />
          <button className="boton-principal" disabled={envClave.enviando}>{envClave.enviando ? "Guardando…" : "Cambiar contraseña"}</button>
        </form>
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
          <Mensajes estado={envBorrar} />
          <button className="boton-eliminar" disabled={!confirmo || envBorrar.enviando}>{envBorrar.enviando ? "Borrando…" : "Borrar mi cuenta"}</button>
        </form>
      </section>

      <p className="propuesta-meta">
        Consulta cómo usamos tus datos en el <Link to="/privacidad">aviso de privacidad</Link>.
      </p>
    </div>
  );
}

export default MiCuenta;
