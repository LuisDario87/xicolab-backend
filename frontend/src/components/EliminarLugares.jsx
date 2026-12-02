import { useCallback, useEffect, useState } from "react";
import { enviar, leer, olvidar } from "../api";
import { API } from "../data/sitio";

// Apartado del panel de desarrollador: elegir destino y sección, y eliminar lugares
function EliminarLugares({ catalogo }) {
  const [idDestino, setIdDestino] = useState(catalogo.destinos.find((d) => d.slug === "xicotepec")?.id_destino ?? "");
  const [idCategoria, setIdCategoria] = useState(catalogo.categorias[0]?.id_categoria ?? "");
  const categoria = catalogo.categorias.find((c) => c.id_categoria === Number(idCategoria));
  const [idSub, setIdSub] = useState(categoria?.subcategorias[0]?.id_subcategoria ?? "");
  const [resultado, setResultado] = useState({ clave: null, filas: [] }); // lista y a qué selección pertenece
  const [vuelta, setVuelta] = useState(0); // sube para volver a cargar después de eliminar
  const [mensaje, setMensaje] = useState(null); // { tipo: 'ok' | 'error', texto }
  const [borrando, setBorrando] = useState(null);

  const url = `/api/v1/desarrollador/atractivos?id_destino=${idDestino}&id_subcategoria=${idSub}`;
  const clave = `${url}#${vuelta}`;
  const lugares = resultado.clave === clave ? resultado.filas : null; // null = cargando

  useEffect(() => {
    if (!idDestino || !idSub) return;
    let vigente = true;
    leer(url).then(
      (filas) => vigente && setResultado({ clave, filas }),
      (err) => {
        if (!vigente) return;
        setResultado({ clave, filas: [] });
        setMensaje({ tipo: "error", texto: err.message });
      }
    );
    return () => {
      vigente = false;
    };
  }, [url, clave, idDestino, idSub]);

  const cargar = useCallback(() => setVuelta((n) => n + 1), []);

  const cambiarCategoria = (id) => {
    setIdCategoria(id);
    const c = catalogo.categorias.find((x) => x.id_categoria === Number(id));
    setIdSub(c?.subcategorias[0]?.id_subcategoria ?? "");
  };

  const eliminar = async (lugar) => {
    const seguro = window.confirm(
      `¿Eliminar "${lugar.nombre}"?\n\nSe borrará de la base de datos junto con sus fotos y su información de accesibilidad. Esto NO se puede deshacer.`
    );
    if (!seguro) return;
    setBorrando(lugar.id_atractivo);
    setMensaje(null);
    try {
      await enviar(`/api/v1/desarrollador/atractivos/${lugar.id_atractivo}`, undefined, "DELETE");
      const d = catalogo.destinos.find((x) => x.id_destino === Number(idDestino));
      if (d) olvidar(API.destino(d.slug));
      setMensaje({ tipo: "ok", texto: `Se eliminó "${lugar.nombre}".` });
      cargar();
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setBorrando(null);
    }
  };

  return (
    <div className="formulario">
      <div className="fila-campos">
        <label>
          Destino
          <select value={idDestino} onChange={(e) => setIdDestino(e.target.value)}>
            {catalogo.destinos.map((d) => (
              <option key={d.id_destino} value={d.id_destino}>{d.nombre} ({d.estado})</option>
            ))}
          </select>
        </label>
        <label>
          Categoría
          <select value={idCategoria} onChange={(e) => cambiarCategoria(e.target.value)}>
            {catalogo.categorias.map((c) => (
              <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
            ))}
          </select>
        </label>
        <label>
          Sección
          <select value={idSub} onChange={(e) => setIdSub(e.target.value)}>
            {categoria?.subcategorias.map((s) => (
              <option key={s.id_subcategoria} value={s.id_subcategoria}>{s.nombre}</option>
            ))}
          </select>
        </label>
      </div>

      {mensaje && (
        <p className={mensaje.tipo === "ok" ? "form-ok" : "form-error"} role={mensaje.tipo === "ok" ? "status" : "alert"}>
          {mensaje.texto}
        </p>
      )}

      {lugares === null ? (
        <p>Cargando lugares…</p>
      ) : lugares.length === 0 ? (
        <p className="parrafo">No hay lugares en esta sección.</p>
      ) : (
        <ul className="lista-lugares">
          {lugares.map((l) => (
            <li key={l.id_atractivo}>
              {l.imagen ? <img src={l.imagen} alt="" /> : <span className="miniatura-vacia" aria-hidden="true">Sin foto</span>}
              <div>
                <strong>{l.nombre}</strong>
                <small>{l.creado_por ? `Agregado por ${l.creado_por}` : "Contenido original"}</small>
              </div>
              <button className="boton-eliminar" onClick={() => eliminar(l)} disabled={borrando === l.id_atractivo}>
                {borrando === l.id_atractivo ? "Eliminando…" : "Eliminar"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default EliminarLugares;
