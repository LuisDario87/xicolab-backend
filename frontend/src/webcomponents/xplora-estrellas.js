/**
 * <xplora-estrellas valor="3.5"></xplora-estrellas>
 *
 * Web Component nativo (Custom Elements + Shadow DOM), sin React: funciona en cualquier página HTML.
 * Muestra una calificación de 0 a 5 estrellas; acepta decimales (3.5 = tres estrellas y media).
 *
 * Atributos:
 *   valor     número de 0 a 5
 *   etiqueta  texto para lectores de pantalla (por defecto: "Calificación: N de 5 estrellas")
 *
 * Personalización desde fuera (CSS de la página), sin romper el encapsulamiento:
 *   --estrella-llena   color de las estrellas llenas
 *   --estrella-vacia   color de las vacías
 *   --estrella-sombra  sombra de las estrellas
 *   El tamaño lo da el ancho del elemento (width).
 */
const ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17.1l-6.1 3.5 1.5-6.8-5.2-4.6 6.9-.7z"/></svg>';
const FILA = ESTRELLA.repeat(5);

const plantilla = document.createElement("template");
plantilla.innerHTML = `
  <style>
    :host { display: inline-block; width: 7em; line-height: 0; vertical-align: middle; }
    :host([hidden]) { display: none; }
    .caja { position: relative; }
    .fila { display: flex; filter: var(--estrella-sombra, none); }
    .fila svg { flex: 1; aspect-ratio: 1; }
    .vacias svg { fill: var(--estrella-vacia, #d9d5c8); }
    /* Las llenas van encima y se recortan según el valor (así se pueden ver medias estrellas) */
    .llenas { position: absolute; inset: 0; }
    .llenas svg { fill: var(--estrella-llena, #f8e217); }
  </style>
  <div class="caja" part="caja">
    <div class="fila vacias">${FILA}</div>
    <div class="fila llenas">${FILA}</div>
  </div>
`;

class XploraEstrellas extends HTMLElement {
  static observedAttributes = ["valor", "etiqueta"];

  constructor() {
    super();
    // Shadow DOM: sus estilos no afectan a la página y los de la página no lo rompen
    this.attachShadow({ mode: "open" }).appendChild(plantilla.content.cloneNode(true));
    this._llenas = this.shadowRoot.querySelector(".llenas");
  }

  // Ciclo de vida: se llama al insertarse en la página
  connectedCallback() {
    this.setAttribute("role", "img");
    this._pintar();
  }

  // Ciclo de vida: se llama cuando cambia "valor" o "etiqueta"
  attributeChangedCallback() {
    this._pintar();
  }

  // También se puede usar como propiedad: elemento.valor = 4
  get valor() {
    const n = Number(this.getAttribute("valor"));
    return Number.isFinite(n) ? Math.min(5, Math.max(0, n)) : 0;
  }
  set valor(n) {
    this.setAttribute("valor", String(n));
  }

  _pintar() {
    const valor = this.valor;
    this._llenas.style.clipPath = `inset(0 ${100 - (valor / 5) * 100}% 0 0)`;
    const texto = Number.isInteger(valor) ? valor : valor.toFixed(1);
    this.setAttribute("aria-label", this.getAttribute("etiqueta") || `Calificación: ${texto} de 5 estrellas`);
  }
}

if (!customElements.get("xplora-estrellas")) customElements.define("xplora-estrellas", XploraEstrellas);

export default XploraEstrellas;
