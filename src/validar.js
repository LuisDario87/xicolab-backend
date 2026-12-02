// Validaciones sencillas para los datos que llegan de los formularios

const texto = (v, { max = 255, min = 0 } = {}) => {
  if (v === undefined || v === null) return min > 0 ? null : '';
  const s = String(v).trim();
  if (s.length < min || s.length > max) return null;
  return s;
};

const opcional = (v, max = 255) => {
  const s = texto(v, { max });
  return s === '' ? null : s;
};

const email = (v) => {
  const s = texto(v, { max: 150, min: 5 });
  return s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s.toLowerCase() : null;
};

const entero = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

const telefono = (v) => {
  const s = opcional(v, 20);
  if (s === null) return null;
  return /^[\d\s()+-]{7,20}$/.test(s) ? s : undefined; // undefined = inválido
};

// Error 400 con un mensaje para el usuario
class ErrorDatos extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.status = 400;
  }
}

module.exports = { texto, opcional, email, entero, telefono, ErrorDatos };
