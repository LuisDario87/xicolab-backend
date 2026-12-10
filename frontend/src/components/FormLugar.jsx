import { useEffect, useState } from "react";
import BotonCamara from "./BotonCamara";

const MAX_MB = 8;

/**
 * Formulario de un lugar. Lo usan el administrador (cualquier sección, con calificación y foto)
 * y el prestador (solo negocios: secciones de plantilla "tarjeta").
 * Muestra los campos que corresponden a la plantilla de la categoría elegida.
 * onEnviar(datos, foto) recibe foto = { archivo, nombre } o null.
 */
function FormLugar({ catalogo, soloNegocios = false, conCalificacion = false, conFoto = false, textoBoton, onEnviar }) {
  const [foto, setFoto] = useState(null); // { archivo, vista }

  // Libera la vista previa al cambiar de foto o salir
  useEffect(() => () => foto && URL.revokeObjectURL(foto.vista), [foto]);

  const elegirFoto = (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    usarFoto(archivo);
  };
  // Sirve igual para una imagen elegida o una foto recién tomada con la cámara
  const usarFoto = (archivo) => {
    setError("");
    if (!archivo) return;
    if (!archivo.type.startsWith("image/") || archivo.type === "image/svg+xml") {
      setError("Elige un archivo de imagen (JPG, PNG, WebP o GIF).");
      return setFoto(null);
    }
    if (archivo.size > MAX_MB * 1024 * 1024) {
      setError(`La imagen pesa más de ${MAX_MB} MB. Usa una más ligera.`);
      return setFoto(null);
    }
    setFoto({ archivo, vista: URL.createObjectURL(archivo) });
  };
  const categorias = catalogo.categorias.filter((c) => !soloNegocios || c.plantilla === "tarjeta");
  const [idDestino, setIdDestino] = useState(catalogo.destinos.find((d) => d.slug === "xicotepec")?.id_destino ?? "");
  const [idCategoria, setIdCategoria] = useState(categorias[0]?.id_categoria ?? "");
  const categoria = categorias.find((c) => c.id_categoria === Number(idCategoria));
  const [idSub, setIdSub] = useState(categoria?.subcategorias[0]?.id_subcategoria ?? "");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);

  const destino = catalogo.destinos.find((d) => d.id_destino === Number(idDestino));
  const plantilla = categoria?.plantilla;

  const cambiarCategoria = (id) => {
    setIdCategoria(id);
    const c = categorias.find((x) => x.id_categoria === Number(id));
    setIdSub(c?.subcategorias[0]?.id_subcategoria ?? "");
  };

  const enviar = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const datos = Object.fromEntries([...f.entries()].filter(([k]) => !["accesibilidad", "imagen", "nombre_imagen"].includes(k)));
    datos.accesibilidad = f.getAll("accesibilidad");
    datos.id_destino = Number(idDestino);
    datos.id_subcategoria = Number(idSub);
    const datosFoto = foto ? { archivo: foto.archivo, nombre: String(f.get("nombre_imagen") || "").trim() } : null;
    setError("");
    setOk("");
    setEnviando(true);
    try {
      const mensaje = await onEnviar(datos, datosFoto);
      setOk(mensaje);
      form.reset();
      setFoto(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className="formulario formulario-lugar" onSubmit={enviar}>
      <div className="fila-campos">
        <label>
          Destino
          <select value={idDestino} onChange={(e) => setIdDestino(e.target.value)} required>
            {catalogo.destinos.map((d) => (
              <option key={d.id_destino} value={d.id_destino}>
                {d.nombre} ({d.estado}){d.tiene_portal ? "" : " – sin página aún"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Categoría
          <select value={idCategoria} onChange={(e) => cambiarCategoria(e.target.value)} required>
            {categorias.map((c) => (
              <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
            ))}
          </select>
        </label>
        <label>
          Sección
          <select value={idSub} onChange={(e) => setIdSub(e.target.value)} required>
            {categoria?.subcategorias.map((s) => (
              <option key={s.id_subcategoria} value={s.id_subcategoria}>{s.nombre}</option>
            ))}
          </select>
        </label>
      </div>
      {destino && !destino.tiene_portal && (
        <p className="form-aviso">
          {destino.nombre} todavía no tiene página pública: el lugar se guardará, pero se verá en la app hasta que el
          destino se publique.
        </p>
      )}

      <label>
        Nombre {soloNegocios ? "de tu negocio" : "del lugar"}
        <input name="nombre" required minLength={2} maxLength={150} />
      </label>
      <label>
        Descripción
        <textarea name="descripcion" required minLength={10} maxLength={5000} rows={5} placeholder="¿Qué ofrece? ¿Qué lo hace especial?" />
      </label>
      <label>
        Ubicación
        <input name="ubicacion" maxLength={255} placeholder="Calle, número, colonia" />
      </label>

      {conFoto && (
        <fieldset className="grupo-foto">
          <legend>Foto</legend>
          <div className="foto-campos">
            <div className="fotos-botones">
              <label className="foto-elegir">
                <span className="boton-secundario">{foto ? "Cambiar imagen" : "Elegir imagen"}</span>
                <input
                  key={foto ? "con-foto" : "sin-foto"}
                  type="file"
                  name="imagen"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={elegirFoto}
                  className="sr-only"
                />
              </label>
              <BotonCamara onFoto={usarFoto} onError={setError} />
            </div>
            <small>JPG, PNG, WebP o GIF · máximo {MAX_MB} MB. Se optimiza automáticamente.</small>
            {foto && (
              <>
                <img src={foto.vista} alt="Vista previa de la foto elegida" className="foto-vista" />
                <label>
                  Nombre de la imagen
                  <input
                    name="nombre_imagen"
                    maxLength={255}
                    required
                    placeholder="Ej. Fachada del restaurante con terraza"
                  />
                  <small>Describe lo que se ve: lo leen los lectores de pantalla.</small>
                </label>
                <button type="button" className="enlace" onClick={() => setFoto(null)}>
                  Quitar imagen
                </button>
              </>
            )}
          </div>
        </fieldset>
      )}

      {plantilla === "tarjeta" && (
        <div className="fila-campos">
          <label>
            Teléfono
            <input name="telefono" type="tel" maxLength={20} placeholder="764 000 0000" />
          </label>
          <label>
            Horario
            <input name="horarios" maxLength={255} placeholder="Lunes a domingo, 9:00 a 18:00" />
          </label>
        </div>
      )}
      {plantilla === "lugar" && (
        <>
          <label>
            Tipo de camino
            <textarea name="tipo_camino" rows={3} maxLength={5000} />
          </label>
          <label>
            Recomendaciones
            <textarea name="recomendaciones" rows={3} maxLength={5000} />
          </label>
        </>
      )}
      {/* Actividades y fecha solo en Festividades; Cultura e Historia solo lleva nombre, foto, descripción y ubicación */}
      {plantilla === "ficha" && categoria?.slug === "festividades-y-tradiciones" && (
        <>
          <label>
            Actividades
            <textarea name="actividades" rows={3} maxLength={5000} />
          </label>
          <label>
            Fecha
            <input name="fecha_evento" maxLength={150} placeholder="Ej. 24 de junio" />
          </label>
        </>
      )}

      {plantilla === "tarjeta" && (
        <fieldset className="grupo-casillas">
          <legend>Accesibilidad</legend>
          {catalogo.accesibilidad
            .filter((t) => t.icono)
            .map((t) => (
              <label key={t.clave} className="casilla">
                <input type="checkbox" name="accesibilidad" value={t.clave} />
                <img src={t.icono} alt="" />
                <span>{t.nombre}</span>
              </label>
            ))}
        </fieldset>
      )}

      {conCalificacion && plantilla === "tarjeta" && (
        <label>
          Calificación (estrellas)
          <select name="calificacion" defaultValue="">
            <option value="">Sin calificación</option>
            {[5, 4, 3, 2, 1, 0].map((n) => (
              <option key={n} value={n}>{"★".repeat(n) + "☆".repeat(5 - n)} ({n})</option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      {ok && <p className="form-ok" role="status">{ok}</p>}
      <button className="boton-principal" disabled={enviando}>{enviando ? "Guardando…" : textoBoton}</button>
    </form>
  );
}

export default FormLugar;
