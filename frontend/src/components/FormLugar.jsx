import { useState } from "react";

/**
 * Formulario de un lugar. Lo usan el desarrollador (cualquier sección, con calificación)
 * y el prestador (solo negocios: secciones de plantilla "tarjeta").
 * Muestra los campos que corresponden a la plantilla de la categoría elegida.
 */
function FormLugar({ catalogo, soloNegocios = false, conCalificacion = false, textoBoton, onEnviar }) {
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
    const datos = Object.fromEntries([...f.entries()].filter(([k]) => k !== "accesibilidad"));
    datos.accesibilidad = f.getAll("accesibilidad");
    datos.id_destino = Number(idDestino);
    datos.id_subcategoria = Number(idSub);
    setError("");
    setOk("");
    setEnviando(true);
    try {
      const mensaje = await onEnviar(datos);
      setOk(mensaje);
      form.reset();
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
      {plantilla === "ficha" && (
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
