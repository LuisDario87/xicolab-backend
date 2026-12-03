import { useState } from "react";
import { enviar } from "../api";
import { useSesion } from "../context/Sesion";

// Aviso para cuentas que todavía no confirman su correo, con botón para reenviar el enlace
function AvisoCorreo({ accion }) {
  const { usuario, refrescar } = useSesion();
  const [estado, setEstado] = useState({ enviando: false, ok: "", error: "" });

  const reenviar = async () => {
    setEstado({ enviando: true, ok: "", error: "" });
    try {
      const r = await enviar("/api/v1/auth/verificar/reenviar");
      if (r.yaConfirmado) return void (await refrescar());
      setEstado({ enviando: false, ok: `Listo: te enviamos otro enlace a ${usuario.email}. Revisa también la carpeta de spam.`, error: "" });
    } catch (err) {
      setEstado({ enviando: false, ok: "", error: err.message });
    }
  };

  return (
    <div className="aviso-correo" role="status">
      <p>
        <strong>Confirma tu correo</strong> para {accion}. Te enviamos un enlace a <strong>{usuario.email}</strong> cuando
        creaste tu cuenta.
      </p>
      {estado.ok && <p className="form-ok">{estado.ok}</p>}
      {estado.error && <p className="form-error" role="alert">{estado.error}</p>}
      <div className="propuesta-acciones">
        <button type="button" className="boton-secundario" onClick={reenviar} disabled={estado.enviando}>
          {estado.enviando ? "Enviando…" : "Enviar el enlace otra vez"}
        </button>
        <button type="button" className="enlace" onClick={refrescar}>Ya lo confirmé</button>
      </div>
    </div>
  );
}

export default AvisoCorreo;
