/**
 * Envío de correos (recuperar contraseña, avisos de la cuenta) con Gmail u otro servidor SMTP.
 *
 * Configuración en .env (con Gmail se usa una "contraseña de aplicación", NO la contraseña normal):
 *   SMTP_HOST=smtp.gmail.com
 *   SMTP_PORT=465
 *   SMTP_USER=tu.correo@gmail.com
 *   SMTP_PASS=xxxx xxxx xxxx xxxx        (contraseña de aplicación de 16 letras)
 *   MAIL_FROM="XplorA <tu.correo@gmail.com>"
 *   APP_URL=https://tu-enlace.devtunnels.ms   (dirección pública de la app, para los enlaces del correo)
 *
 * En un hosting que bloquea SMTP (Render gratis) se usa la API de Brevo por HTTPS:
 *   BREVO_API_KEY=xkeysib-...           (Brevo → SMTP & API → API Keys)
 *   MAIL_FROM="XplorA <tu.correo@gmail.com>"   (ese correo debe estar verificado como remitente en Brevo)
 * Si BREVO_API_KEY existe, se usa Brevo en lugar de SMTP.
 *
 * Si no está configurado y NO es producción, el correo se muestra en la consola del servidor
 * (así se puede probar sin Gmail). En producción sin configurar, solo se avisa del error.
 */
const nodemailer = require('nodemailer');

const BREVO = process.env.BREVO_API_KEY || '';
const configurado = Boolean(BREVO || (process.env.SMTP_USER && process.env.SMTP_PASS));
const produccion = process.env.NODE_ENV === 'production';

let transporte = null;
if (BREVO) {
  console.log('[Correo] Listo para enviar con Brevo (API por HTTPS)');
} else if (configurado) {
  const puerto = Number(process.env.SMTP_PORT) || 465;
  transporte = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: puerto,
    secure: puerto === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  transporte.verify().then(
    () => console.log(`[Correo] Listo para enviar desde ${process.env.SMTP_USER}`),
    (err) => console.warn('[Correo] No se pudo conectar con el servidor de correo:', err.message)
  );
} else {
  console.warn('[Correo] SMTP sin configurar en .env: los correos se mostrarán en esta consola en vez de enviarse.');
}

const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Plantilla con los colores de XplorA. parrafos: textos; boton: { texto, url } opcional
function plantilla({ titulo, saludo, parrafos, boton, nota }) {
  const p = parrafos.map((t) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#4a2c1d">${escapar(t)}</p>`).join('');
  const b = boton
    ? `<p style="margin:22px 0;text-align:center"><a href="${escapar(boton.url)}" style="display:inline-block;background:#8b3a0e;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;font-size:16px">${escapar(boton.texto)}</a></p>
       <p style="margin:0 0 14px;font-size:13px;color:#6b5a50">Si el botón no funciona, copia y pega este enlace en tu navegador:<br><span style="word-break:break-all">${escapar(boton.url)}</span></p>`
    : '';
  const n = nota ? `<p style="margin:18px 0 0;font-size:13px;color:#6b5a50">${escapar(nota)}</p>` : '';
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#d9d5c8;font-family:Segoe UI,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d9d5c8;padding:24px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
      <tr><td style="background:#8b3a0e;color:#ffffff;padding:18px 26px;font-size:24px;font-weight:bold">XplorA</td></tr>
      <tr><td style="padding:26px">
        <h1 style="margin:0 0 16px;font-size:22px;color:#8b3a0e">${escapar(titulo)}</h1>
        <p style="margin:0 0 14px;font-size:16px;color:#4a2c1d">${escapar(saludo)}</p>
        ${p}${b}${n}
      </td></tr>
      <tr><td style="background:#4a2d1f;color:#ffffff;padding:12px 26px;font-size:12px;text-align:center">XplorA · Turismo inclusivo</td></tr>
    </table>
  </td></tr></table></body></html>`;
  const texto = [titulo, '', saludo, '', ...parrafos, ...(boton ? ['', `${boton.texto}: ${boton.url}`] : []), ...(nota ? ['', nota] : [])].join('\n');
  return { html, texto };
}

// Envía un correo. Nunca lanza error: si falla, lo registra y devuelve false (la acción del usuario ya ocurrió).
async function enviarCorreo({ para, asunto, ...contenido }) {
  const { html, texto } = plantilla(contenido);
  if (BREVO) return enviarConBrevo({ para, asunto, html, texto });
  if (!transporte) {
    if (!produccion) {
      console.log(`\n========== [Correo de prueba – no enviado] ==========\nPara: ${para}\nAsunto: ${asunto}\n\n${texto}\n=====================================================\n`);
    } else {
      console.error(`[Correo] No se envió "${asunto}" a ${para}: falta configurar SMTP en .env`);
    }
    return false;
  }
  try {
    await transporte.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: para, subject: asunto, text: texto, html });
    return true;
  } catch (err) {
    console.error(`[Correo] Error al enviar "${asunto}":`, err.message);
    return false;
  }
}

// "XplorA <correo@gmail.com>" -> { name: 'XplorA', email: 'correo@gmail.com' }
function remitente() {
  const de = process.env.MAIL_FROM || process.env.SMTP_USER || '';
  const m = de.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || 'XplorA', email: m[2].trim() } : { name: 'XplorA', email: de.trim() };
}

async function enviarConBrevo({ para, asunto, html, texto }) {
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': BREVO, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: remitente(), to: [{ email: para }], subject: asunto, htmlContent: html, textContent: texto }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.error(`[Correo] Brevo rechazó "${asunto}" (${res.status}):`, (await res.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[Correo] Error al enviar "${asunto}" con Brevo:`, err.message);
    return false;
  }
}

// Dirección pública de la app para los enlaces del correo
function urlPublica(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  const host = req.get('x-forwarded-host') || req.get('host');
  return `${req.protocol}://${host}`;
}

module.exports = { enviarCorreo, urlPublica, correoConfigurado: configurado };
