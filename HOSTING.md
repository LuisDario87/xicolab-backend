# Subir XplorA a internet (gratis)

| Pieza | Servicio gratis | Para qué |
| --- | --- | --- |
| Servidor | **Render** (plan Free) | Corre la app con un link fijo y HTTPS |
| Base de datos | **TiDB Cloud** (Starter, compatible con MySQL) | Todos los datos y las fotos subidas |
| Correos | **Brevo** (300 al día) | "Olvidé mi contraseña", confirmar correo, avisos |

Límites del plan gratis de Render: si nadie entra en 15 minutos la app se duerme y la siguiente
visita tarda alrededor de 1 minuto en abrir. Render no guarda archivos, por eso las fotos van en la base
(`FOTOS_EN_BD=1`), y no deja usar Gmail directo, por eso el correo va por Brevo.

---

## Paso 1. Base de datos en TiDB Cloud

1. Crea una cuenta en https://tidbcloud.com y un cluster **Starter** (gratis). Región: la más cercana (por ejemplo `us-east-1` o `us-west-2`).
2. En el cluster entra a **Connect**. Anota el **host**, **puerto (4000)**, **usuario** (algo como `xxxx.root`) y genera la **contraseña**. Guárdala bien: no se vuelve a mostrar.
3. En MySQL Workbench crea una conexión nueva con esos datos. En la pestaña SSL elige `Require`.

## Paso 2. Pasar tus datos

1. En Workbench, con tu conexión **local**: *Server → Data Export*, marca `xicolab_db`,
   elige **Export to Self-Contained File** y activa **Include Create Schema**.
2. Abre la conexión de **TiDB**, abre ese archivo `.sql` (*File → Open SQL Script*) y ejecútalo (⚡).
3. En la misma conexión de TiDB ejecuta solo el `CREATE TABLE` de `database/migraciones/010_fotos_en_bd.sql`
   (el `GRANT` del final no hace falta en TiDB).
4. Copia las fotos que ya subiste a la base de TiDB. En PowerShell, dentro de la carpeta del proyecto:
   ```powershell
   $env:DB_HOST="(host de TiDB)"; $env:DB_PORT="4000"; $env:DB_USER="(usuario de TiDB)"; $env:DB_PASSWORD="(contraseña de TiDB)"; $env:DB_SSL="1"; node scripts/fotos_a_bd.js
   ```
   Debe decir `Fotos copiadas a la base: N`. Cierra esa ventana de PowerShell al terminar.

## Paso 3. Correo con Brevo

1. Crea una cuenta en https://www.brevo.com (plan Free).
2. *Senders, domains & dedicated IPs → Senders → Add a sender*: agrega el correo que mandará los avisos y confírmalo con el código que te llega.
3. *SMTP & API → API Keys → Generate a new API key*. Cópiala (empieza con `xkeysib-`).

## Paso 4. Servidor en Render

1. Crea una cuenta en https://render.com entrando **con tu GitHub**.
2. *New → Blueprint* y elige el repositorio `xicolab-backend`. Render lee `render.yaml` y te pide los valores que faltan:
   - `DB_HOST`, `DB_USER`, `DB_PASSWORD`: los de TiDB.
   - `BREVO_API_KEY`: la de Brevo.
   - `MAIL_FROM`: `XplorA <el-correo-que-verificaste@gmail.com>`
   - `APP_URL`: déjalo vacío por ahora.
   - `PRIVACIDAD_RESPONSABLE` y `PRIVACIDAD_CORREO`: los mismos de tu `.env`.
3. *Apply*. Espera a que diga **Live** (unos minutos).
4. Copia el link que te da Render (por ejemplo `https://xplora.onrender.com`), ponlo en `APP_URL`
   (*Environment*) y guarda. Render se reinicia solo.

## Paso 5. Revisar

- `https://(tu-link)/api/v1/health` → `{"status":"online"}`
- Abre la app, inicia sesión, sube una foto desde el panel, recarga y comprueba que la foto sigue.
- Prueba "Olvidé mi contraseña" y revisa que llegue el correo (también en Spam).

Cada `git push` a la rama `pwa-xplora` actualiza la app en Render automáticamente.

---

## Otros hostings

La app también funciona en hostings con disco permanente (Railway, un VPS…): en vez de `FOTOS_EN_BD`
usa `DIR_SUBIDAS` y `DIR_PRIVADAS` apuntando al disco, y si el hosting permite SMTP puedes seguir con Gmail
(`SMTP_USER`/`SMTP_PASS` y sin `BREVO_API_KEY`). Todas las variables están en `.env.example`.
