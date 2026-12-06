import { useRef, useState } from "react";
import { enviar, enviarOGuardar, MENSAJE_EN_COLA, olvidar, useLeer } from "../api";
import SelectorFoto from "./SelectorFoto";
import UbicacionMapa from "./UbicacionMapa";

const NUEVO = "nuevo";

// Formulario de un pueblo: vacío para crear, o con sus datos para editar
function FormularioPueblo({ idEstado, estadoNombre, pueblo, onGuardado, onEliminado }) {
  const esNuevo = !pueblo;
  const [tarjeta, setTarjeta] = useState(null);
  const [portada, setPortada] = useState(null);
  const [quitarPortada, setQuitarPortada] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const nombreRef = useRef(null);
  const portadaPropia = pueblo && pueblo.imagen_portada && pueblo.imagen_portada !== pueblo.imagen ? pueblo.imagen_portada : null;
  const conContenido = pueblo && (pueblo.lugares > 0 || pueblo.propuestas > 0);

  const guardar = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    f.set("tiene_portal", form.elements.tiene_portal.checked ? "true" : "false");
    f.set("destacado", form.elements.destacado.checked ? "true" : "false");
    if (esNuevo) {
      if (!tarjeta) return setError("Elige una foto para la tarjeta del pueblo.");
      f.set("id_estado", idEstado);
    }
    if (tarjeta) f.set("imagen", tarjeta);
    if (portada) f.set("portada", portada);
    if (quitarPortada && !portada) f.set("quitar_portada", "true");
    setOcupado(true);
    setError("");
    try {
      const nombre = f.get("nombre");
      const { enCola } = esNuevo
        ? await enviarOGuardar("/api/v1/administrador/destinos", f, "POST", { descripcion: `Pueblo nuevo: ${nombre}` })
        : await enviarOGuardar(`/api/v1/administrador/destinos/${pueblo.id_destino}`, f, "PUT", {
            descripcion: `Cambios en el pueblo: ${nombre}`,
            clave: `destino-${pueblo.id_destino}`,
          });
      olvidar(); // páginas públicas del estado, del pueblo y del inicio
      onGuardado(
        enCola
          ? MENSAJE_EN_COLA
          : esNuevo
            ? `Listo: se creó el pueblo "${nombre}" y se guardó en la base de datos.`
            : `Listo: se guardaron los cambios de "${nombre}".`
      );
      if (esNuevo) {
        form.reset();
        setTarjeta(null);
        setPortada(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar el pueblo "${pueblo.nombre}"?\n\nSe borrará de la base de datos con sus textos y fotos. Esto NO se puede deshacer.`)) return;
    setOcupado(true);
    try {
      await enviar(`/api/v1/administrador/destinos/${pueblo.id_destino}`, undefined, "DELETE");
      olvidar();
      onEliminado(pueblo.nombre);
    } catch (err) {
      setError(err.message);
      setOcupado(false);
    }
  };

  return (
    <form className="formulario" onSubmit={guardar}>
      <div className="fila-campos">
        <label>
          Nombre del pueblo
          <input ref={nombreRef} name="nombre" required minLength={2} maxLength={100} defaultValue={pueblo?.nombre || ""} placeholder="Ej. Zacatlán de las Manzanas" />
        </label>
        <label>
          Nombre corto (título de su portada)
          <input name="nombre_corto" maxLength={60} defaultValue={pueblo?.nombre_corto || ""} placeholder="Ej. Zacatlán" />
        </label>
      </div>

      <SelectorFoto etiqueta="Foto de la tarjeta" actual={pueblo?.imagen} onArchivo={setTarjeta} onError={setError} ayuda="La que aparece en la lista de Pueblos Mágicos del estado." />
      {tarjeta && (
        <label>
          Nombre de la imagen
          <input name="nombre_imagen" maxLength={255} placeholder="Ej. Reloj floral del centro" />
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
        onError={setError}
        ayuda="La foto grande de su página. Si no hay, se usa la de la tarjeta."
      />

      <label>
        Resumen (texto corto de la portada)
        <textarea name="resumen" rows={2} maxLength={400} defaultValue={pueblo?.resumen || ""} />
      </label>
      <label>
        Acerca del pueblo
        <textarea name="descripcion" rows={5} maxLength={5000} defaultValue={pueblo?.descripcion || ""} placeholder="Puedes separar párrafos con una línea en blanco." />
        <small>Para quitar un texto, bórralo y guarda.</small>
      </label>
      <UbicacionMapa
        latitudInicial={pueblo?.latitud}
        longitudInicial={pueblo?.longitud}
        nivel="destino"
        obtenerConsulta={() => {
          const n = nombreRef.current?.value.trim();
          return n ? `${n}, ${estadoNombre}, México` : "";
        }}
        onError={setError}
      />
      <label className="casilla">
        <input type="checkbox" name="tiene_portal" defaultChecked={pueblo?.tiene_portal || false} />
        <span>Su página está publicada (si no, su tarjeta aparece como "Próximamente").</span>
      </label>
      <label className="casilla">
        <input type="checkbox" name="destacado" defaultChecked={pueblo?.destacado || false} />
        <span>Mostrarlo en "Destinos y experiencias sugeridas" de la página de inicio.</span>
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="propuesta-acciones">
        <button className="boton-principal" disabled={ocupado}>{ocupado ? "Guardando…" : esNuevo ? "Crear pueblo" : "Guardar cambios"}</button>
        {!esNuevo && (
          <button type="button" className="boton-eliminar" onClick={eliminar} disabled={ocupado || conContenido}>Eliminar pueblo</button>
        )}
      </div>
      {conContenido && (
        <p className="propuesta-meta">
          Tiene {pueblo.lugares} lugar(es) y {pueblo.propuestas} propuesta(s). Para eliminarlo, primero elimina sus lugares ("Eliminar lugares") y sus propuestas.
        </p>
      )}
    </form>
  );
}

// Pestaña "Pueblos" del panel de administrador: los Pueblos Mágicos (destinos) de cada estado
function AdminPueblos({ onCatalogoCambio }) {
  const estados = useLeer("/api/v1/administrador/estados");
  const [idEstado, setIdEstado] = useState(null);
  const [elegido, setElegido] = useState(NUEVO);
  const [aviso, setAviso] = useState("");

  const estadoInicial = estados.datos?.find((e) => e.slug === "puebla")?.id_estado ?? estados.datos?.[0]?.id_estado;
  const idActual = idEstado ?? estadoInicial;
  const pueblos = useLeer(idActual ? `/api/v1/administrador/destinos?id_estado=${idActual}` : null);

  if (estados.error) return <p className="form-error" role="alert">{estados.error.message}</p>;
  if (!estados.datos) return <p>Cargando estados…</p>;
  const pueblo = pueblos.datos?.find((d) => String(d.id_destino) === elegido) || null;

  const recargar = () => {
    pueblos.recargar();
    estados.recargar(); // cambia cuántos destinos tiene el estado
    onCatalogoCambio?.(); // "Agregar lugar" usa la lista de destinos
  };

  return (
    <section className="panel-tarjeta">
      <div className="fila-campos formulario selector-registro">
        <label>
          Estado
          <select
            value={idActual}
            onChange={(e) => {
              setIdEstado(Number(e.target.value));
              setElegido(NUEVO);
              setAviso("");
            }}
          >
            {estados.datos.map((e) => (
              <option key={e.id_estado} value={e.id_estado}>{e.nombre} ({e.destinos} pueblos)</option>
            ))}
          </select>
        </label>
        <label>
          ¿Qué quieres hacer?
          <select value={elegido} onChange={(e) => { setElegido(e.target.value); setAviso(""); }} disabled={!pueblos.datos}>
            <option value={NUEVO}>➕ Agregar un pueblo nuevo</option>
            {pueblos.datos?.length > 0 && (
              <optgroup label="Editar un pueblo existente">
                {pueblos.datos.map((d) => (
                  <option key={d.id_destino} value={d.id_destino}>
                    {d.nombre}{d.tiene_portal ? " (publicado)" : ""} · {d.lugares} lugares
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      </div>
      {aviso && <p className="form-ok" role="status">{aviso}</p>}
      {pueblos.error ? (
        <p className="form-error" role="alert">{pueblos.error.message}</p>
      ) : !pueblos.datos ? (
        <p>Cargando pueblos…</p>
      ) : (
        <FormularioPueblo
          key={`${idActual}-${elegido}-${JSON.stringify(pueblo)}`}
          idEstado={idActual}
          estadoNombre={estados.datos.find((e) => e.id_estado === idActual)?.nombre || ""}
          pueblo={pueblo}
          onGuardado={(texto) => {
            setAviso(texto);
            recargar();
          }}
          onEliminado={(nombre) => {
            setAviso(`Se eliminó el pueblo "${nombre}".`);
            setElegido(NUEVO);
            recargar();
          }}
        />
      )}
    </section>
  );
}

export default AdminPueblos;
