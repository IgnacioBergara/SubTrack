# ADR 0013: Despliegue en Vercel y Neon, con el cron en GitHub Actions

- **Estado:** aceptada
- **Fecha:** 2026-12-05

## Contexto

Hasta la 1.2.1 la app solo corría en local y en el CI. Para el portfolio hace falta una URL pública, y para RF-14 algo que dispare el job de avisos una vez por día. La app necesita:

- un runtime de Node para Next.js (páginas server, route handlers y el SDK de Stripe);
- un Postgres al que se le apliquen las migraciones antes de servir la versión nueva;
- un scheduler que llame a `POST /api/jobs/renewal-alerts` con `Authorization: Bearer <CRON_SECRET>`;
- todo con planes gratuitos y sin secretos en el repo (RNF-04).

## Decisión

- **Vercel para la app.** Detecta Next.js sin configuración. Cada push a `main` despliega producción.
  - El build de producción es el script `vercel-build`: primero `scripts/migrate-deploy.mjs` (`prisma migrate deploy`) y después `next build`. Si una migración falla, el despliegue se corta y sigue en pie la versión anterior.
  - `engines.node` fija Node 22 o 24, los mismos que el CI y el desarrollo local.
- **Neon para Postgres.** Es un Postgres administrado y serverless, con plan gratuito.
  - La app usa la conexión con pooler, que aguanta muchas funciones serverless a la vez.
  - Las migraciones van por la conexión directa (`DIRECT_DATABASE_URL`), porque el pooler en modo transacción no sostiene los locks que usa `prisma migrate`. Sin esa variable, el script usa `DATABASE_URL`: así sirve igual para un Postgres sin pooler.
  - No se agrega `directUrl` al schema de Prisma: obligaría a definir una variable más en desarrollo, en el CI y en los tests, donde no hay pooler.
- **El cron en un workflow programado de GitHub Actions** (`.github/workflows/renewal-alerts.yml`), no en el cron de Vercel.
  - El cron de Vercel llama con `GET`, y el job es un `POST` porque cambia estado. Usarlo obligaría a abrir el job a `GET` solo por la plataforma.
  - El workflow manda el mismo `POST` que documenta la API, y sirve para cualquier hosting.
  - Sin `APP_URL` o `CRON_SECRET` configurados termina sin error: un fork o un repo sin desplegar no falla todos los días.
- **Solo `main` se despliega.** `vercel.json` apaga los despliegues de las demás ramas: una preview necesitaría su propia base, y sin ella cada PR mostraría un despliegue fallido. Además, las variables se cargan solo para el entorno Production, así que aunque se despliegue otra rama, nunca toca la base de producción.

## Consecuencias

- El repo no tiene secretos ni configuración atada a una cuenta: las variables se cargan en Vercel y en GitHub, y el README explica cada una.
- Migrar en el build acopla el despliegue al esquema: una migración que rompe la versión anterior la deja sin servicio entre la migración y el final del build. Con un solo usuario de portfolio es aceptable. Con tráfico real, las migraciones tendrían que ser compatibles hacia atrás (expandir y después contraer).
- GitHub puede demorar los workflows programados, y los desactiva si el repo pasa 60 días sin actividad. Para avisos con días de anticipación alcanza: una demora de minutos no cambia qué aviso corresponde, y correrlo de más no los repite (RN-09).
- Los mails siguen yendo al log (`LogEmailSender`): en producción se ven en los logs de Vercel. Mandarlos de verdad es otro adaptador de `EmailSender` (por ejemplo, con Resend), sin tocar el caso de uso.
- Los tests no cubren el despliegue: el script de migraciones se probó a mano contra el Postgres local, con y sin `DIRECT_DATABASE_URL`. La verificación es el primer despliegue, siguiendo la guía del README.
