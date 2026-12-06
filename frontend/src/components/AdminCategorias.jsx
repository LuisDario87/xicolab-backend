import { useState } from "react";
import { enviar, enviarOGuardar, MENSAJE_EN_COLA, olvidar, useLeer } from "../api";

const NUEVA = "nueva";
const PLANTILLAS = [
  { valor: "tarjeta", nombre: "Tarjetas de negocio", ayuda: "Foto, descripción, horario, teléfono, accesibilidad y estrellas (como Restaurantes u Hospedaje)." },
  { valor: "lugar", nombre: "Lugares de naturaleza", ayuda: "Dos fotos, descripción, ubicación, tipo de camino y recomendaciones (como Cascadas)." },
  { valor: "ficha", nombre: "Fichas en dos columnas", ayuda: "Foto, descripción y ubicación, de dos en dos (como Arquitectura o Festividades)." },
];

const usoTexto = (s) =>
  [s.lugares ? `${s.lugares} lugar${s.lugares === 1 ? "" : "es"}` : null, s.propuestas ? `${s.propuestas} propuesta${s.propuestas === 1 ? "" : "s"}` : null]
    .filter(Boolean)
    .join(" · ");

// Formulario de una categoría: vacía para crear, o con sus datos para editar
function FormularioCategoria({ categoria, onGuardado, onEliminada }) {
  const esNueva = !categoria;
  const [plantilla, setPlantilla] = useState(categoria?.plantilla || "tarjeta");
  // Cada sección: { clave, id_subcategoria?, nombre, lugares, propuestas }
  const [secciones, setSecciones] = useState(() =>
    categoria ? categoria.secciones.map((s) => ({ ...s, clave: `s${s.id_subcategoria}` })) : [{ clave: "n0", nombre: "" }]
  );
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cambiar = (clave, nombre) => setSecciones((l) => l.map((s) => (s.clave === clave ? { ...s, nombre } : s)));
  const quitar = (clave) => setSecciones((l) => l.filter((s) => s.clave !== clave));
  const mover = (i, d) =>
    setSecciones((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const copia = [...l];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });

  const guardar = async (e) => {
    e.preventDefault();
    const nombre = e.currentTarget.elements.nombre.value;
    const cuerpo = { nombre, plantilla, secciones: secciones.map((s) => ({ id_subcategoria: s.id_subcategoria, nombre: s.nombre })) };
    setOcupado(true);
    setMsg("");
    try {
      const { enCola } = esNueva
        ? await enviarOGuardar("/api/v1/administrador/categorias", cuerpo, "POST", { descripcion: `Categoría nueva: ${nombre}` })
        : await enviarOGuardar(`/api/v1/administrador/categorias/${categoria.id_categoria}`, cuerpo, "PUT", {
            descripcion: `Cambios en la categoría: ${nombre}`,
            clave: `categoria-${categoria.id_categoria}`,
          });
      olvidar();
      onGuardado(
        enCola
          ? MENSAJE_EN_COLA
          : esNueva
          ? `Listo: se creó la categoría "${nombre}". Ya está disponible para todos los destinos: agrégale lugares en "Agregar lugar" y aparecerá en la app.`
          : `Listo: se guardaron los cambios de "${nombre}".`
      );
      if (esNueva) {
        e.target.reset();
        setPlantilla("tarjeta");
        setSecciones([{ clave: "n0", nombre: "" }]);
      }
    } catch (err) {
      setMsg(err.message);
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar la categoría "${categoria.nombre}" y sus secciones?\n\nEsto NO se puede deshacer.`)) return;
    setOcupado(true);
    try {
      await enviar(`/api/v1/administrador/categorias/${categoria.id_categoria}`, undefined, "DELETE");
      olvidar();
      onEliminada(categoria.nombre);
    } catch (err) {
      setMsg(err.message);
      setOcupado(false);
    }
  };

  return (
    <form className="formulario" onSubmit={guardar}>
      <label>
        Nombre de la categoría
        <input name="nombre" required minLength={2} maxLength={60} defaultValue={categoria?.nombre || ""} placeholder="Ej. Artesanías" />
      </label>

      <fieldset className="grupo-casillas grupo-plantillas">
        <legend>¿Cómo se mostrarán sus lugares?</legend>
        {PLANTILLAS.map((p) => (
          <label key={p.valor} className="casilla">
            <input type="radio" name="plantilla" value={p.valor} checked={plantilla === p.valor} onChange={() => setPlantilla(p.valor)} />
            <span>
              <strong>{p.nombre}</strong>
              <br />
              <small>{p.ayuda}</small>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className="grupo-foto">
        <legend>Secciones (pestañas)</legend>
        <div className="foto-campos">
          {secciones.map((s, i) => {
            const enUso = s.lugares > 0 || s.propuestas > 0;
            return (
              <div key={s.clave} className="fila-seccion">
                <input
                  aria-label={`Sección ${i + 1}`}
                  value={s.nombre}
                  onChange={(e) => cambiar(s.clave, e.target.value)}
                  maxLength={80}
                  required
                  placeholder="Nombre de la sección"
                />
                {enUso && <span className="etiqueta-uso">{usoTexto(s)}</span>}
                <button type="button" className="enlace" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir sección ${i + 1}`}>↑</button>
                <button type="button" className="enlace" onClick={() => mover(i, 1)} disabled={i === secciones.length - 1} aria-label={`Bajar sección ${i + 1}`}>↓</button>
                {secciones.length > 1 && (
                  <button
                    type="button"
                    className="enlace"
                    onClick={() => quitar(s.clave)}
                    disabled={enUso}
                    title={enUso ? "Tiene contenido: elimina primero sus lugares" : undefined}
                    aria-label={`Quitar sección ${i + 1}`}
                  >
                    Quitar
                  </button>
                )}
              </div>
            );
          })}
          {secciones.length < 10 && (
            <button type="button" className="boton-secundario" onClick={() => setSecciones((l) => [...l, { clave: `n${Date.now()}`, nombre: "" }])}>
              + Agregar sección
            </button>
          )}
          <small>Las secciones con lugares no se pueden quitar hasta eliminar esos lugares.</small>
        </div>
      </fieldset>

      {msg && <p className="form-error" role="alert">{msg}</p>}

      <div className="propuesta-acciones">
        <button className="boton-principal" disabled={ocupado}>{ocupado ? "Guardando…" : esNueva ? "Crear categoría" : "Guardar cambios"}</button>
        {!esNueva && (
          <button type="button" className="boton-eliminar" onClick={eliminar} disabled={ocupado || categoria.lugares > 0}>
            Eliminar categoría
          </button>
        )}
      </div>
      {!esNueva && categoria.lugares > 0 && (
        <p className="propuesta-meta">Tiene {categoria.lugares} lugar(es); para eliminarla, primero elimina sus lugares en "Eliminar lugares".</p>
      )}
    </form>
  );
}

// Pestaña "Categorías" del panel de administrador
function AdminCategorias({ onCatalogoCambio }) {
  const lista = useLeer("/api/v1/administrador/categorias");
  const [elegida, setElegida] = useState(NUEVA);
  const [aviso, setAviso] = useState("");

  if (lista.error) return <p className="form-error" role="alert">{lista.error.message}</p>;
  if (!lista.datos) return <p>Cargando categorías…</p>;
  const categoria = lista.datos.find((c) => String(c.id_categoria) === elegida) || null;

  const recargar = () => {
    lista.recargar();
    onCatalogoCambio?.(); // para que "Agregar lugar" vea la categoría nueva o los cambios
  };

  return (
    <section className="panel-tarjeta">
      <p className="form-aviso">
        Las categorías son las mismas para <strong>todos los estados y destinos</strong>: al crear una, ya queda disponible para
        cualquiera de ellos. En cada destino aparece cuando tiene al menos un lugar.
      </p>
      <label className="formulario selector-registro">
        ¿Qué quieres hacer?
        <select value={elegida} onChange={(e) => { setElegida(e.target.value); setAviso(""); }}>
          <option value={NUEVA}>➕ Crear una categoría nueva</option>
          <optgroup label="Editar una categoría existente">
            {lista.datos.map((c) => (
              <option key={c.id_categoria} value={c.id_categoria}>
                {c.nombre} ({c.secciones.length} secciones · {c.lugares} lugares)
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {aviso && <p className="form-ok" role="status">{aviso}</p>}
      <FormularioCategoria
        key={`${elegida}-${JSON.stringify(categoria)}`}
        categoria={categoria}
        onGuardado={(texto) => {
          setAviso(texto);
          recargar();
        }}
        onEliminada={(nombre) => {
          setAviso(`Se eliminó la categoría "${nombre}".`);
          setElegida(NUEVA);
          recargar();
        }}
      />
    </section>
  );
}

export default AdminCategorias;
