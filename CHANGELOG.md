# Changelog

Todos los cambios relevantes de SubTrack se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [versionado semántico](https://semver.org/lang/es/).

## [Unreleased]

### Added

- Sección "Demo" en el README, con el enlace a la app publicada y la tarjeta de prueba de Stripe.

## [1.3.1] - 2026-12-05

Hotfix: Vercel frenaba el primer despliegue porque la versión de Next.js tenía una vulnerabilidad crítica.

### Security

- Next.js y `eslint-config-next` pasan de 15.5.4 a 15.5.29, el último parche de la rama 15.5. La 15.5.4 está afectada por [CVE-2025-66478](https://vercel.link/CVE-2025-66478), una ejecución remota de código en los React Server Components, y Vercel no publica builds con esa versión.

### Fixed

- `vercel.json` desplegaba igual las ramas con barra, como `hotfix/1.3.1`: el patrón `*` de minimatch no cruza `/`. Pasa a `**`, que apaga todas las ramas menos `main`. Sin eso, cada PR mostraba un despliegue de preview fallido, porque las variables existen solo en Production.

## [1.3.0] - 2026-12-05

Despliegue: la app queda lista para publicarse en Vercel con Postgres en Neon, y los avisos de renovación se disparan solos una vez por día.

### Added

- Despliegue en Vercel con Postgres en Neon ([ADR 0013](docs/adr/0013-despliegue-en-vercel-y-neon.md)):
  - el script `vercel-build` aplica las migraciones (por la conexión directa si está `DIRECT_DATABASE_URL`) y después compila;
  - `vercel.json` despliega solo `main`.
- Workflow `renewal-alerts.yml`: dispara los avisos de renovación una vez por día contra la app desplegada (RF-14). Sin `APP_URL` o `CRON_SECRET` configurados, termina sin error.
- Guía de despliegue en el README, con cada variable de entorno.

### Changed

- `engines.node` pasa a Node 22 o 24: Node 20 ya no tiene soporte.

## [1.2.1] - 2026-12-05

Hotfix: en pantallas angostas, el encabezado se salía de la pantalla.

### Fixed

- En un celular, el encabezado de las páginas con sesión medía más que la pantalla: "Cuenta" y "Cerrar sesión" quedaban afuera y la página se desplazaba en horizontal. Ahora el menú baja a su propia fila y se parte en varias líneas, y un email largo en `/account` se corta donde haga falta. A 320 px ninguna página pide scroll horizontal (RNF-12, WCAG 1.4.10).

### Added

- Tests E2E de pantallas angostas (6 escenarios, 75 en total).

## [1.2.0] - 2026-12-05

La interfaz queda completa: cada función de la API tiene su pantalla. Se suman la página de cuenta y la gestión de categorías, y el listado se puede filtrar por categoría.

### Added

- `/account`, la página de cuenta, con el link "Cuenta" en el encabezado:
  - muestra el email de la cuenta;
  - avisos de renovación (RF-14, RN-09): se elige cuántos días antes llega el aviso, de 1 a 30. A una cuenta Free le explica que los emails son de Pro, con link al plan;
  - exportación: el link "Descargar CSV" baja todas las suscripciones (RF-15);
  - borrado de cuenta con la contraseña actual y una confirmación. Si la cuenta es Pro, primero se cancela el cobro en Stripe. Después, el login confirma que la cuenta se borró (RF-16).
- `/categories`, con el link "Categorías" en el encabezado (RF-10, RF-12):
  - en Pro, crear categorías, renombrarlas en la misma fila y borrarlas con confirmación;
  - en Free, el aviso de que las categorías son de Pro, con link al plan. Borrar sigue disponible en cualquier plan;
  - los errores se muestran en español: nombre vacío, de más de 40 caracteres, repetido o categoría con suscripciones.
- Categorías en las suscripciones (RF-07, RF-10):
  - selector "Categoría" al crear y al editar, solo en Pro;
  - columna "Categoría" en el listado cuando el usuario tiene categorías;
  - filtro por categoría, solo en Pro, que se combina con el filtro por estado (`?status=…&categoryId=…`). Un `categoryId` ajeno en la URL se ignora.
- Caso de uso `getAccount`: el email y la configuración de avisos, sin el hash de la contraseña.
- 35 escenarios E2E nuevos (69 en total): página de cuenta y categorías.

## [1.1.0] - 2026-12-04

Pantallas: la app se usa desde el navegador de punta a punta, incluido el pago de Pro en modo test, y los flujos principales tienen tests E2E.

### Added

- `/register` y `/login`: registro e inicio de sesión. Al registrarse se inicia sesión directamente, y los errores del servidor se muestran en español. `/` lleva a las suscripciones, y sin sesión cualquier página protegida lleva al login (RF-04, RF-05).
- `/subscriptions`, la pantalla principal (RF-06, RF-07, RF-11):
  - panel de gastos con el total mensual, el total anual y el desglose por categoría, un bloque por moneda;
  - formulario de alta. El importe se escribe en unidades ("10,99" o "10.99") y viaja en centavos;
  - listado ordenado por próxima renovación, con filtro por estado.
- Desde cada fila del listado se puede editar, pausar, reanudar, cancelar y borrar. Cancelar y borrar piden confirmación (RF-08, RF-09).
- `/subscriptions/:id/edit`: edición con los datos precargados. Una suscripción ajena o inexistente responde 404 (RF-08, RNF-05).
- `/billing`: el plan actual y su límite. En Free, los beneficios de Pro y el botón para pagarlo en el checkout de Stripe. Al volver del checkout se informa si el pago se confirmó, sigue en proceso o se canceló (RF-12, RF-13).
- Los avisos del límite Free llevan a la pantalla de plan (RF-12).
- Accesibilidad (RNF-12):
  - formularios con etiquetas y `autocomplete`, que se completan con el teclado;
  - foco visible en todos los controles y colores con contraste AA;
  - errores en una región `role="alert"` y avisos con `role="status"`;
  - tabla con caption y encabezados de fila.
- Página 404 en español para toda la app.
- Tests E2E con Playwright contra la app compilada y un Postgres real (RNF-03):
  - 34 escenarios: registro, alta de suscripciones, gestión y upgrade a Pro;
  - corren en el CI después del build, y si fallan publican el reporte;
  - script `npm run test:e2e` y variable `E2E_DATABASE_URL`, en un schema `e2e` aparte.
- Doble local de Stripe para los E2E: imita la API de checkout y la página de pago, y manda el webhook firmado con el secreto de test. La variable opcional `STRIPE_API_BASE_URL` apunta el SDK a ese doble.
- Caso de uso `getPlan`.
- ADR 0012 (E2E con un doble local de Stripe).

### Changed

- El layout pasa a `lang="es"`, con un solo tema claro.

## [1.0.0] - 2026-12-03

Primera versión completa: se suman la exportación de suscripciones a CSV y el borrado de cuenta, que cancela la suscripción Pro en Stripe.

### Added

- `GET /api/subscriptions/export`: descarga todas las suscripciones del usuario como CSV, en el mismo orden que el listado, en cualquier plan (RF-15).
  - Columnas: `name`, `category`, `amount`, `currency`, `cycle`, `startDate`, `nextRenewal`, `monthlyCost` y `status`. No incluye ids internos.
  - Los importes van en unidades con punto decimal (`10.99`). Las líneas terminan en CRLF y los campos con comas, comillas o saltos de línea van entre comillas (RFC 4180).
  - Una celda que empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro lleva un apóstrofo adelante, para que la planilla no la ejecute como fórmula.
  - Responde `text/csv; charset=utf-8` con BOM UTF-8 (para que Excel muestre bien los acentos), como adjunto `subtrack-suscripciones-AAAA-MM-DD.csv` y con `Cache-Control: no-store`.
- `DELETE /api/account { password }`: borra la cuenta con todos sus datos (sesiones, suscripciones, categorías y avisos) y responde 204 con la cookie de sesión borrada (RF-16).
  - Pide la contraseña actual: si no coincide, responde 403 `INVALID_PASSWORD` y no toca nada. Un body sin `password` de texto responde 400 `INVALID_BODY`.
  - Si el usuario es Pro, primero cancela su suscripción en Stripe. Si Stripe falla, la cuenta queda intacta y el borrado se puede reintentar.
  - Si Stripe ya no tiene la suscripción, se toma como cancelada.
- El webhook de checkout guarda el id de la suscripción de Stripe junto con el plan, y se limpia al volver a Free (RF-16).
- Migración `add_user_gateway_subscription_id`.
- ADR 0011 (exportación a CSV y borrado de cuenta).

## [0.6.0] - 2026-12-03

Avisos de renovación por email para el plan Pro, y categorías como función de Pro.

### Added

- Avisos de renovación: cada usuario Pro recibe un email por cada suscripción activa a la que le faltan N días o menos para renovar. Las pausadas y canceladas no generan avisos (RF-14, RN-09, RN-06).
- Cada renovación se avisa una sola vez, aunque el proceso corra varias veces el mismo día o los días siguientes. Si un envío falla, la próxima corrida lo reintenta (RN-09).
- `POST /api/jobs/renewal-alerts`: corre el proceso de avisos y responde `{ sent, failed }`. Lo dispara un cron con `Authorization: Bearer <CRON_SECRET>`; sin el secreto responde 401 `UNAUTHORIZED` (RF-14, RNF-04).
- `GET` y `PATCH /api/account/alerts`: leer y cambiar N, de 1 a 30 días (3 por defecto). `alertsEnabled` indica si al usuario le llegan avisos, es decir, si es Pro. Un N inválido responde 400 `ALERT_DAYS_INVALID` (RN-09).
- El envío de email está detrás de la interfaz `EmailSender`. Por ahora el adaptador escribe cada mail en el log (RF-14).
- Variable de entorno `CRON_SECRET`, documentada en `.env.example`.
- Migración `add_renewal_alerts`: columna `users.alert_days_before`, con un `CHECK` de 1 a 30, y tabla `renewal_alerts`, única por suscripción y fecha de renovación.
- ADR 0010 (avisos de renovación).

### Changed

- Las categorías son parte del plan Pro. En Free, crear o renombrar una categoría, crear una suscripción con categoría y asignarle o cambiarle la categoría a una suscripción responden 403 `CATEGORIES_REQUIRE_PRO`, con la misma información de upgrade que el límite de suscripciones. Listar y borrar categorías, sacarle la categoría a una suscripción y editarla sin cambiarla siguen disponibles, para que quien deja Pro conserve sus datos (RF-12, RF-10).

## [0.5.0] - 2026-12-03

Planes Free y Pro: el plan Free limita las suscripciones activas y el upgrade a Pro se paga con Stripe en modo test.

### Added

- Cada usuario tiene un plan, `free` por defecto. El plan Free permite hasta 5 suscripciones activas, y Pro no tiene límite (RF-12, RN-07).
- Crear una suscripción o reanudar una pausada con 5 activas responde 403 `FREE_PLAN_LIMIT_REACHED` (RF-12, RN-07).
- Con más de 5 activas en el plan Free, por ejemplo después de dejar Pro, las suscripciones quedan en solo lectura: editarlas responde 403 `FREE_PLAN_READ_ONLY`. Borrar, pausar y cancelar siempre se permiten, así el usuario puede volver a quedar dentro del límite (RN-10).
- Los 403 del plan traen `upgrade: { plan: "pro", message }` con un mensaje listo para mostrar. El límite se revisa después de comprobar que la suscripción es del usuario, así una ajena sigue respondiendo 404 (RF-12, RN-08).
- `POST /api/billing/checkout`: crea un Checkout de Stripe en modo suscripción para el precio Pro y devuelve su URL. Un usuario que ya es Pro recibe 409 `ALREADY_PRO` (RF-13).
- `POST /api/billing/webhook`: verifica la firma de Stripe sobre el cuerpo crudo y responde 400 `INVALID_SIGNATURE` si falta o no coincide. `checkout.session.completed` pasa al usuario a Pro (salvo un pago `unpaid`) y `customer.subscription.deleted` lo vuelve a Free. Los demás eventos responden 200 sin efecto (RF-13, RNF-07).
- Los webhooks son idempotentes: un evento se aplica solo si es más nuevo que el último cambio de plan, así los repetidos y los que llegan atrasados no tienen efecto (RF-13).
- Variables de entorno `APP_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` y `STRIPE_PRICE_ID`, documentadas en `.env.example`. Solo se exigen al usar el pago, así el build y las demás rutas no las necesitan (RNF-04).
- Migraciones `add_user_plan` y `add_user_plan_changed_at`.
- Dependencia `stripe`.
- ADR 0009 (límite del plan Free y pagos con Stripe).

## [0.4.0] - 2026-11-30

Categorías y panel de gastos: cada usuario agrupa sus suscripciones y ve cuánto gasta por mes y por año.

### Added

- `GET` y `POST /api/categories`: las categorías del usuario, ordenadas por nombre en español, y su alta. El nombre se normaliza (sin espacios sobrantes, hasta 40 caracteres) y es único por usuario sin distinguir mayúsculas, garantizado por un índice único (RF-10).
- `PATCH` y `DELETE /api/categories/:id`: renombrar y borrar. Una categoría que usa alguna suscripción no se borra y responde 409 `CATEGORY_IN_USE`. Una categoría ajena responde el mismo 404 que una inexistente (RF-10, RN-08).
- Las suscripciones aceptan `categoryId` al crearlas y editarlas (`null` las deja sin categoría). Una categoría ajena o inexistente responde 400 `CATEGORY_NOT_FOUND` (RF-10).
- `GET /api/subscriptions?categoryId=`: filtro por categoría, combinable con el filtro por estado (RF-07, RF-10).
- `GET /api/dashboard`: total mensual, total anual y desglose por categoría de las suscripciones activas, con un bloque por moneda (RF-11, RN-06).
- Costo anual exacto por ciclo: semanal × 52, mensual × 12, trimestral × 4 y anual × 1 (RF-11).
- Migración `create_categories`, con la clave foránea de la suscripción en `NO ACTION` para que la base impida borrar una categoría en uso.
- ADR 0008 (totales del panel de gastos).

## [0.3.0] - 2026-11-30

CRUD de suscripciones: cada usuario crea, lista, edita, borra, pausa, reanuda y cancela las suyas.

### Added

- `POST /api/subscriptions`: crea una suscripción para el usuario de la sesión y devuelve su próxima renovación y su costo mensual (RF-06).
- Validación de fecha de inicio (`YYYY-MM-DD` real, bisiestos incluidos) y de moneda (código de 3 letras, normalizado a mayúsculas). La moneda se guarda pero no se convierte (RF-06).
- `GET /api/subscriptions?status=`: las suscripciones del usuario ordenadas por próxima renovación, con filtro opcional por estado. 500 suscripciones se listan en menos de 300 ms (RF-07, RNF-06).
- `PATCH` y `DELETE /api/subscriptions/:id`: edición parcial validada como una suscripción completa, y borrado. Solo el dueño puede hacerlo (RF-08).
- `POST /api/subscriptions/:id/status`: pausar, reanudar y cancelar, con el instante de cada cambio. Cancelar es definitivo, y una transición no permitida responde 409 (RF-09).
- Una suscripción pausada o cancelada no tiene próxima renovación, cuesta 0 por mes y va al final del listado (RN-06).
- Una suscripción ajena responde el mismo 404 que una inexistente, en todos los endpoints (RN-08, RNF-05).
- "Hoy" se calcula como la fecha UTC del reloj inyectado (RNF-08).
- Migraciones `create_subscriptions` y `add_subscription_status_changed_at`, con enums de Postgres para el ciclo y el estado.
- ADR 0007 (aislamiento por usuario).

## [0.2.0] - 2026-11-28

Cuentas de usuario: registro, login y logout con sesiones en PostgreSQL.

### Added

- `POST /api/auth/register`: registro con email y contraseña. El email se guarda en minúsculas y sin espacios, y es único aunque dos registros lleguen a la vez (RF-04).
- Contraseñas guardadas con bcrypt de costo 12 y como máximo 72 bytes, para que bcrypt no las trunque sin avisar (RNF-04).
- `POST /api/auth/login`: crea una sesión de 30 días y manda su token en una cookie `HttpOnly`, `Secure` y `SameSite=Lax` (RF-05).
- `POST /api/auth/logout`: cierra la sesión de la cookie y borra la cookie. Las demás sesiones del usuario siguen abiertas (RF-05).
- Un único `401 INVALID_CREDENTIALS` para un email inexistente y para una contraseña incorrecta, con el mismo tiempo de respuesta en los dos casos (RF-05).
- Las sesiones se guardan con el hash SHA-256 del token, nunca con el token. Vencen a los 30 días y se borran solas al consultarlas vencidas (RF-05).
- PostgreSQL con Prisma, levantado con Docker Compose. Migraciones `create_users` y `create_sessions`.
- Tests de integración contra un schema `test` propio, también en el CI con un servicio de Postgres.
- Arquitectura en capas `domain`, `application` e `infrastructure`, con ports y un composition root. ESLint bloquea las dependencias en la dirección equivocada.
- ADRs 0005 (capas y ports) y 0006 (sesiones en la base).

## [0.1.0] - 2026-11-21

Primera release: el núcleo del dominio como funciones puras, sin framework ni base de datos.

### Added

- Cálculo de la próxima renovación para ciclos semanal, mensual, trimestral y anual, con ajuste a fin de mes y años bisiestos (RF-01, RN-02, RN-03).
- Costo mensual equivalente de cualquier ciclo, en centavos y redondeado al centavo (RF-02, RN-04).
- Validación de suscripciones: nombre obligatorio, importe entero mayor que 0 y ciclo conocido, con todos los errores juntos (RF-03, RN-01, RN-05).
- Proyecto base: Next.js con TypeScript estricto, ESLint, Prettier, Vitest con umbrales de cobertura y CI en GitHub Actions.
- ADRs iniciales en `docs/adr/`.

[Unreleased]: https://github.com/IgnacioBergara/SubTrack/compare/v1.3.1...HEAD
[1.3.1]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v1.3.1
[1.3.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v1.3.0
[1.2.1]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v1.2.1
[1.2.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v1.2.0
[1.1.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v1.1.0
[1.0.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v1.0.0
[0.6.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v0.6.0
[0.5.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v0.5.0
[0.4.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v0.4.0
[0.3.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v0.3.0
[0.2.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v0.2.0
[0.1.0]: https://github.com/IgnacioBergara/SubTrack/releases/tag/v0.1.0
