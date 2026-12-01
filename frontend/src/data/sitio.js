import xplora from "./xplora.json";

export const { categorias, xicotepec, puebla, heroes } = xplora;

export const TELEFONO = "764 764 0212";

export const destinos = [
  { nombre: "Xicotepec de Juárez", estado: "Puebla", imagen: "/images/destinos/xicotepec.png", ruta: "/destinos/xicotepec" },
  { nombre: "Huauchinango", estado: "Puebla", imagen: "/images/destinos/huauchinango.png" },
  { nombre: "Pahuatlán", estado: "Puebla", imagen: "/images/destinos/pahuatlan.png" },
  { nombre: "Tetela de Ocampo", estado: "Puebla", imagen: "/images/destinos/tetela.png" },
];

const nombresEstados = [
  ["Aguascalientes", "/images/estados/aguascalientes.png"], ["Baja California", "/images/estados/baja-california.png"], ["Baja California Sur", "/images/estados/baja-california-sur.png"],
  ["Campeche", "/images/estados/campeche.png"], ["Chiapas", "/images/estados/chiapas.png"], ["Chihuahua", "/images/estados/chihuahua.png"], ["Ciudad de México", "/images/estados/cdmx.png"],
  ["Coahuila", "/images/estados/coahuila.png"], ["Colima", "/images/estados/colima.png"], ["Durango", "/images/estados/durango.png"], ["Estado de México", "/images/estados/estado-mexico.png"],
  ["Guanajuato", "/images/estados/guanajuato.png"], ["Guerrero", "/images/estados/guerrero.png"], ["Hidalgo", "/images/estados/hidalgo.png"], ["Jalisco", "/images/estados/jalisco.png"],
  ["Michoacán", "/images/estados/michoacan.png"], ["Morelos", "/images/estados/morelos.png"], ["Nayarit", "/images/estados/nayarit.png"], ["Nuevo León", "/images/estados/nuevo-leon.png"],
  ["Oaxaca", "/images/estados/oaxaca.png"], ["Puebla", "/images/estados/puebla.png"], ["Querétaro", "/images/estados/queretaro.png"], ["Quintana Roo", "/images/estados/quintana-roo.png"],
  ["San Luis Potosí", "/images/estados/san-luis-potosi.png"], ["Sinaloa", "/images/estados/sinaloa.png"], ["Sonora", "/images/estados/sonora.png"], ["Tabasco", "/images/estados/tabasco.png"],
  ["Tamaulipas", "/images/estados/tamaulipas.png"], ["Tlaxcala", "/images/estados/tlaxcala.png"], ["Veracruz", "/images/estados/veracruz.png"], ["Yucatán", "/images/estados/yucatan.png"],
  ["Zacatecas", "/images/estados/zacatecas.png"],
];

export const estados = nombresEstados.map(([nombre, imagen]) => ({
  nombre,
  imagen,
  ruta: nombre === "Puebla" ? "/estados/puebla" : null,
}));

export const ACCESIBILIDAD = {
  rampa: { icono: "/img/rampa.webp", texto: "Acceso con rampa" },
  senas: { icono: "/img/senas.webp", texto: "Atención en lengua de señas" },
  braille: { icono: "/img/braille.webp", texto: "Menú o señalética en braille" },
  estacionamiento: { icono: "/img/estacionamiento.webp", texto: "Estacionamiento accesible" },
};

export const sinAcentos = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const mapsUrl = (lugar) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lugar}, Xicotepec de Juárez, Puebla`)}`;
