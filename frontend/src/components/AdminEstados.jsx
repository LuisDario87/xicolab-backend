import { useRef, useState } from "react";
import { enviar, enviarOGuardar, MENSAJE_EN_COLA, olvidar, useLeer } from "../api";
import SelectorFoto from "./SelectorFoto";
import UbicacionMapa from "./UbicacionMapa";

const NUEVO = "nuevo";

// Formulario de un estado: vacío para crear, o con sus datos para editar
function FormularioEstado({ estado, onGuardado, onEliminado }) {
  const esNuevo = !estado;
  const [tarjeta, setTarjeta] = useState(null);
  const [portada, setPortada] = useState(null);
  const [quitarPortada, setQuitarPortada] = useState(false);
  const [msg, setMsg] = useState({ tipo: "", texto: "" });
  const [ocupado, setOcupado] = useState(false);
  const nombreRef = useRef(null);
  const portadaPropia = estado && estado.imagen_portada && estado.imagen_portada !== estado.imagen ? estado.imagen_portada : null;

  const guardar = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    f.set("tiene_portal", form.elements.tiene_portal.checked ? "true" : "false");
    if (esNuevo && !tarjeta) return setMsg({ tipo: "error", texto: "Elige una foto para la tarjeta del estado." });
    if (tarjeta) f.set("imagen", tarjeta);
    if (portada) f.set("portada", portada);
    if (quitarPortada && !portada) f.set("quitar_portada", "true");
    setOcupado(true);
    setMsg({ tipo: "", texto: "" });
    try {
      const nombre = f.get("nombre");
      const { enCola } = esNuevo
        ? await enviarOGuardar("/api/v1/administrador/estados", f, "POST", { descripcion: `Estado nuevo: ${nombre}` })
        : await enviarOGuardar(`/api/v1/administrador/estados/${estado.id_estado}`, f, "PUT", {
            descripcion: `Cambios en el estado: ${nombre}`,
            clave: `estado-${estado.id_estado}`,
          });
      olvidar(); // las páginas públicas de estados cambian
      onGuardado(
        enCola
          ? MENSAJE_EN_COLA
          : esNuevo
            ? `Listo: se creó el estado "${nombre}" y se guardó en la base de datos.`
            : `Listo: se guardaron los cambios de "${nombre}".`
      );
      if (esNuevo) {
        form.reset();
        setTarjeta(null);
        setPortada(null);
      }
    } catch (err) {
      setMsg({ tipo: "error", texto: err.message });
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar el estado "${estado.nombre}"?\n\nSe borrará de la base de datos con sus textos y fotos. Esto NO se puede deshacer.`)) return;
    setOcupado(true);
    try {
      await enviar(`/api/v1/administrador/estados/${estado.id_estado}`, undefined, "DELETE");
      olvidar();
      onEliminado(estado.nombre);
    } catch (err) {
      setMsg({ tipo: "error", texto: err.message });
      setOcupado(false);
    }
  };

  return (
    <form className="formulario" onSubmit={guardar}>
      <label>
        Nombre del estado
        <input ref={nombreRef} name="nombre" required minLength={2} maxLength={60} defaultValue={estado?.nombre || ""} placeholder="Ej. Hidalgo" />
      </label>

      <SelectorFoto
        etiqueta="Foto de la tarjeta"
        actual={estado?.imagen}
        onArchivo={setTarjeta}
        onError={(t) => setMsg({ tipo: "error", texto: t })}
        ayuda="Es la que aparece en la lista de estados."
      />
      {tarjeta && (
        <label>
          Nombre de la imagen
          <input name="nombre_imagen" maxLength={255} placeholder="Ej. Catedral de la capital al atardecer" />
        </label>
      )}
      <SelectorFoto
        etiqueta="Foto de portada (opcional)"
        actual={portadaPropia}
        quitable
        quitada={quitarPortada}
        onQuitar={() => setQuitarPortada(true)}
        onArchivo={(a) => {
          setPortada(a);
          if (a) setQuitarPortada(false);
        }}
        onError={(t) => setMsg({ tipo: "error", texto: t })}
        ayuda="La foto grande de su página. Si no hay, se usa la de la tarjeta."
      />

      <label>
        Resumen (texto corto de la portada)
        <textarea name="resumen" rows={2} maxLength={400} defaultValue={estado?.resumen || ""} />
      </label>
      <label>
        Acerca del estado
        <textarea name="descripcion" rows={5} maxLength={5000} defaultValue={estado?.descripcion || ""} placeholder="Puedes separar párrafos con una línea en blanco." />
        <small>Para quitar un texto, bórralo y guarda.</small>
      </label>
      <UbicacionMapa
        latitudInicial={estado?.latitud}
        longitudInicial={estado?.longitud}
        nivel="estado"
        obtenerConsulta={() => {
          const n = nombreRef.current?.value.trim();
          return n ? `${n}, México` : "";
        }}
        onError={(t) => setMsg({ tipo: t ? "error" : "", texto: t })}
      />
      <label className="casilla">
        <input type="checkbox" name="tiene_portal" defaultChecked={estado?.tiene_portal || false} />
        <span>
          Su página está publicada (si no, la tarjeta aparece como "Próximamente"). Se publica sola en cuanto tenga un pueblo
          publicado.
        </span>
      </label>

      {msg.texto && <p className={msg.tipo === "ok" ? "form-ok" : "form-error"} role={msg.tipo === "ok" ? "status" : "alert"}>{msg.texto}</p>}

      <div className="propuesta-acciones">
        <button className="boton-principal" disabled={ocupado}>{ocupado ? "Guardando…" : esNuevo ? "Crear estado" : "Guardar cambios"}</button>
        {!esNuevo && (
          <button
            type="button"
            className="boton-eliminar"
            onClick={eliminar}
            disabled={ocupado || estado.destinos > 0}
            title={estado.destinos > 0 ? "Tiene destinos: no se puede eliminar" : undefined}
          >
            Eliminar estado
          </button>
        )}
      </div>
      {!esNuevo && estado.destinos > 0 && (
        <p className="propuesta-meta">Este estado tiene {estado.destinos} destino(s) con sus lugares, por eso no se puede eliminar.</p>
      )}
    </form>
  );
}

// Pestaña "Estados" del panel de administrador
function AdminEstados() {
  const lista = useLeer("/api/v1/administrador/estados");
  const [elegido, setElegido] = useState(NUEVO);
  const [aviso, setAviso] = useState("");

  if (lista.error) return <p className="form-error" role="alert">{lista.error.message}</p>;
  if (!lista.datos) return <p>Cargando estados…</p>;
  const estado = lista.datos.find((e) => String(e.id_estado) === elegido) || null;

  return (
    <section className="panel-tarjeta">
      <label className="formulario selector-registro">
        ¿Qué quieres hacer?
        <select value={elegido} onChange={(e) => { setElegido(e.target.value); setAviso(""); }}>
          <option value={NUEVO}>➕ Crear un estado nuevo</option>
          <optgroup label="Editar un estado existente">
            {lista.datos.map((e) => (
              <option key={e.id_estado} value={e.id_estado}>
                {e.nombre}{e.tiene_portal ? " (publicado)" : ""}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {aviso && <p className="form-ok" role="status">{aviso}</p>}
      <FormularioEstado
        // Al guardar se recargan los datos y el formulario se vuelve a llenar con lo guardado
        key={`${elegido}-${JSON.stringify(estado)}`}
        estado={estado}
        onGuardado={(texto) => {
          setAviso(texto);
          lista.recargar();
        }}
        onEliminado={(nombre) => {
          setAviso(`Se eliminó el estado "${nombre}".`);
          setElegido(NUEVO);
          lista.recargar();
        }}
      />
    </section>
  );
}

export default AdminEstados;
