# Subir XplorA a un hosting

La app es un solo servidor Node (Express) que sirve la PWA y la API, más una base MySQL.
Cualquier hosting que corra Node 20+ y tenga MySQL sirve (Railway, Render, un VPS…).

## 1. Lo que necesita el hosting

| Pieza | Para qué |
| --- | --- |
| Servicio Node | Corre `npm start` (compila la PWA y arranca `src/app.js`) |
| MySQL 8 | La base `xicolab_db` |
| Disco permanente (volumen) | Las fotos subidas desde los paneles. Sin él se **borran** en cada actualización |

## 2. Variables de entorno

Las mismas de `.env.example`, con estos cambios:

```
NODE_ENV=production
TRUST_PROXY=1
APP_URL=https://tu-dominio-o-direccion-del-hosting
DIR_SUBIDAS=/data/subidas
DIR_PRIVADAS=/data/propuestas
DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME  (los que dé el hosting)
JWT_SECRET=  (una cadena larga y aleatoria NUEVA)
```

- `/data` es donde se montó el volumen (cámbialo si el hosting usa otra ruta).
- Si el MySQL del hosting exige conexión cifrada: `DB_SSL=1`.
- El `.env` **nunca** se sube a GitHub: las variables se escriben en el panel del hosting.

## 3. Pasar los datos

1. Exportar la base local (Workbench → Server → Data Export, o):
   `mysqldump -u root -p --port 3307 --routines xicolab_db > xplora.sql`
2. Importarla en el MySQL del hosting.
3. Crear allí el usuario de la app con `database/permisos_xplora_app.sql`.
4. Copiar al volumen las fotos:
   - `public/img/subidas/*` → `DIR_SUBIDAS`
   - `uploads/propuestas/*` → `DIR_PRIVADAS`

## 4. Correo

Gmail usa SMTP (puerto 465). Algunos hostings lo bloquean en planes baratos
(Railway Hobby, por ejemplo). En ese caso hay que usar un plan que lo permita
o un servicio de correo por API.

## 5. Después de subirlo

- Abrir `https://…/api/v1/health` → debe decir `{"status":"online"}`.
- Probar registro, inicio de sesión, subir una foto y "Olvidé mi contraseña".
- Respaldos: activar los respaldos automáticos de MySQL del hosting (o un `mysqldump` periódico).
