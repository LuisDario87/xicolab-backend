import { Link } from "react-router-dom";
import { useApi } from "../api";

// El responsable y el correo de contacto vienen del .env del servidor
// (PRIVACIDAD_RESPONSABLE y PRIVACIDAD_CORREO) para no publicarlos en GitHub.
// Se recomienda que una persona con conocimientos legales revise este aviso.
const ACTUALIZADO = "3 de diciembre de 2026";

// Aviso de privacidad integral (Ley Federal de Protección de Datos Personales en Posesión de los Particulares)
function Privacidad() {
  const { datos } = useApi("/api/v1/privacidad");
  const RESPONSABLE = datos?.responsable || "el equipo de XplorA";
  const correo = datos?.correo;
  const contacto = correo ? <a href={`mailto:${correo}`}>{correo}</a> : "el correo de contacto de XplorA";
  return (
    <div className="contenedor panel aviso-privacidad">
      <header className="panel-encabezado">
        <h1>Aviso de privacidad</h1>
        <p>Última actualización: {ACTUALIZADO}</p>
      </header>

      <section className="panel-tarjeta">
        <h2>¿Quién es responsable de tus datos?</h2>
        <p>
          XplorA es una aplicación de turismo inclusivo. El responsable del uso y la protección de tus datos personales es{" "}
          {RESPONSABLE}. Para cualquier duda sobre este aviso puedes escribir a {contacto}.
        </p>
      </section>

      <section className="panel-tarjeta">
        <h2>¿Qué datos recabamos?</h2>
        <p>Puedes usar XplorA sin crear una cuenta. Solo si creas una, guardamos:</p>
        <ul className="lista-simple">
          <li><strong>Nombre</strong> y <strong>correo electrónico</strong>.</li>
          <li><strong>Contraseña</strong>, guardada cifrada: nadie, ni el equipo de XplorA, puede leerla.</li>
          <li>Tipo de cuenta, fecha en que la creaste y fecha de tu último inicio de sesión.</li>
          <li>Las <strong>opiniones y calificaciones</strong> que publiques.</li>
          <li>
            Si eres prestador de servicios: los datos de tu negocio que propongas (nombre, dirección, teléfono, horario,
            accesibilidad, ubicación y foto).
          </li>
        </ul>
        <p>No recabamos datos personales sensibles, datos financieros ni tu ubicación.</p>
      </section>

      <section className="panel-tarjeta">
        <h2>¿Para qué los usamos?</h2>
        <ul className="lista-simple">
          <li>Crear tu cuenta, iniciar tu sesión y mantenerla segura.</li>
          <li>Mandarte correos necesarios: confirmar tu correo, recuperar tu contraseña y avisarte de cambios en tu cuenta.</li>
          <li>Mostrar tus opiniones junto con tu primer nombre.</li>
          <li>Revisar y, si se aprueban, publicar los negocios que propongas.</li>
        </ul>
        <p>No usamos tus datos para publicidad y no los vendemos.</p>
      </section>

      <section className="panel-tarjeta">
        <h2>¿Con quién los compartimos?</h2>
        <p>
          No compartimos tus datos con otras empresas. Para enviar los correos usamos el servicio de correo de Google
          (Gmail), que solo recibe tu dirección de correo y el mensaje. Los mapas se muestran con OpenStreetMap, que no
          recibe datos de tu cuenta.
        </p>
      </section>

      <section className="panel-tarjeta">
        <h2>Cookies y almacenamiento en tu dispositivo</h2>
        <p>
          Usamos una sola cookie, necesaria para mantener tu sesión iniciada. Además, la app guarda en tu dispositivo tus
          preferencias de accesibilidad (tema, tamaño de letra) y una copia del contenido para que funcione sin internet.
          Si envías algo sin conexión (una opinión o una propuesta), se guarda en tu dispositivo solo hasta que se manda
          al volver la señal; al cerrar sesión se borra la copia de tus paneles. No usamos cookies de rastreo ni de publicidad.
        </p>
      </section>

      <section className="panel-tarjeta">
        <h2>Tus derechos (ARCO)</h2>
        <p>Tienes derecho a Acceder, Rectificar y Cancelar tus datos, y a Oponerte a su uso:</p>
        <ul className="lista-simple">
          <li><strong>Acceder y rectificar:</strong> en <Link to="/cuenta">Mi cuenta</Link> ves tus datos y puedes cambiar tu nombre y tu contraseña.</li>
          <li><strong>Cancelar:</strong> en <Link to="/cuenta">Mi cuenta</Link> puedes borrar tu cuenta con todas tus opiniones y propuestas en cualquier momento.</li>
          <li>Para cualquier otra solicitud escribe a {contacto}. Te responderemos en un plazo máximo de 20 días hábiles.</li>
        </ul>
      </section>

      <section className="panel-tarjeta">
        <h2>Cambios a este aviso</h2>
        <p>Si cambiamos este aviso, publicaremos la nueva versión en esta página con su fecha de actualización.</p>
      </section>
    </div>
  );
}

export default Privacidad;
