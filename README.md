# SubTrack

SaaS para registrar suscripciones (streaming, software, hosting, gimnasio), ver cuánto se gasta por mes y cuándo se renueva cada una. Desarrollado con **TDD** y **GitFlow**.

## Demo

**https://sub-track-green.vercel.app**

- Creá una cuenta con cualquier email: no se verifica y los avisos van al log, no a una casilla.
- Stripe está en modo test. Para pasar a Pro, usá la tarjeta de prueba `4242 4242 4242 4242`, con cualquier fecha futura y cualquier CVC. No se cobra nada.

## Estado

| Release | Contenido                                                   | Estado       |
| ------- | ----------------------------------------------------------- | ------------ |
| v0.1    | Dominio puro: próxima renovación, costo mensual, validación | ✅ Publicada |
| v0.2    | Cuentas: registro, login y sesión                           | ✅ Publicada |
| v0.3    | CRUD de suscripciones                                       | ✅ Publicada |
| v0.4    | Categorías y panel de gastos                                | ✅ Publicada |
| v0.5    | Planes Free/Pro y pagos con Stripe (modo test)              | ✅ Publicada |
| v0.6    | Avisos de renovación y categorías en Pro                    | ✅ Publicada |
| v1.0    | Exportar CSV y eliminar cuenta                              | ✅ Publicada |
| v1.1    | Pantallas y tests E2E, incluido el pago de Pro              | ✅ Publicada |
| v1.2    | Página de cuenta, categorías y filtro por categoría         | ✅ Publicada |
| v1.3    | Despliegue en Vercel y Neon, avisos diarios automáticos     | ✅ Publicada |

Detalle en el [CHANGELOG](CHANGELOG.md).

## Capturas

![Mis suscripciones: panel de gastos por moneda, alta con categoría y listado con filtros y acciones](docs/screenshots/suscripciones.png)

| Categorías                                                               | Cuenta                                                                    |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| ![Categorías: alta, renombrar y borrar](docs/screenshots/categorias.png) | ![Cuenta: avisos, exportación CSV y borrado](docs/screenshots/cuenta.png) |

| Inicio de sesión                                | Plan                                                 |
| ----------------------------------------------- | ---------------------------------------------------- |
| ![Inicio de sesión](docs/screenshots/login.png) | ![Plan Free y pase a Pro](docs/screenshots/plan.png) |

## Stack

TypeScript (strict) · Next.js (App Router) · PostgreSQL + Prisma · Vitest · Playwright · GitHub Actions · Stripe (modo test)

## Arquitectura

```
app  →  infrastructure  →  application  →  domain
```

```
src/
├── domain/          Reglas de negocio como funciones puras. Sin framework, base de datos ni red.
│   ├── next-renewal.ts             Próxima renovación (RN-02, RN-03)
│   ├── monthly-cost.ts             Costo mensual (RN-04) y anual (RF-11) equivalentes
│   ├── subscription-validation.ts  Validación de suscripciones (RN-05)
│   ├── subscription-status.ts      Transiciones de estado (RF-09, RN-06)
│   ├── category.ts                 Nombre de categoría y su clave de comparación (RF-10)
│   ├── expense-summary.ts          Totales por moneda y desglose por categoría (RF-11)
│   ├── plan-limit.ts               Límite del plan Free y categorías en Pro (RN-07, RN-10, RF-12)
│   ├── renewal-alert.ts            Cuándo avisar una renovación y validación de N (RN-09)
│   └── registration-validation.ts  Email y contraseña al registrarse (RF-04)
├── application/     Casos de uso (cuentas, suscripciones, categorías, panel, pagos y avisos) y sus ports.
│   ├── ports/                      Interfaces: repositorios, hasher, tokens, reloj, pagos y email
│   └── testing/                    Dobles en memoria para los tests unitarios
├── infrastructure/  Adaptadores: Prisma, bcrypt, node:crypto, Stripe, email al log, reloj.
│   └── container.ts                Composition root: conecta casos de uso y adaptadores
└── app/             Next.js: páginas, formularios y route handlers en api/
```

- Cada capa solo depende de las de adentro: ESLint bloquea las importaciones en la dirección equivocada.
- Las fechas de calendario son strings `YYYY-MM-DD` y "hoy" se recibe como parámetro. Los instantes vienen del `Clock` inyectado.
- Los importes son enteros en centavos.

### Pantallas

| Página                    | Qué hace                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------- |
| `/register`, `/login`     | Registro (con inicio de sesión directo) e inicio de sesión                            |
| `/subscriptions`          | Panel de gastos, alta, listado con filtros por estado y categoría y acciones por fila |
| `/subscriptions/:id/edit` | Edición con los datos precargados; una suscripción ajena es un 404                    |
| `/categories`             | Crear, renombrar y borrar categorías (crear y renombrar, en Pro)                      |
| `/billing`                | Plan actual y pase a Pro con el checkout de Stripe                                    |
| `/account`                | Email, días de aviso de renovación, descarga del CSV y borrado de cuenta              |

- Las páginas son server components que llaman a los casos de uso con el usuario de la sesión. Sin sesión llevan al login.
- Los formularios llaman a la API: las reglas las valida el servidor y la interfaz traduce los códigos de error a español.
- Accesibilidad (RNF-12): etiquetas en todos los campos, uso completo con teclado, foco visible, contraste AA, errores en `role="alert"`.

### API

| Endpoint                                     | Respuestas                                                  |
| -------------------------------------------- | ----------------------------------------------------------- |
| `POST /api/auth/register`                    | 201 `{ user }` · 400 `{ errors }` · 409 `EMAIL_TAKEN`       |
| `POST /api/auth/login`                       | 200 `{ expiresAt }` + cookie de sesión · 400 · 401 genérico |
| `POST /api/auth/logout`                      | 204 y cookie borrada, haya o no una sesión abierta          |
| `POST /api/subscriptions`                    | 201 `{ subscription }` · 400 `{ errors }` · 401 · 403       |
| `GET /api/subscriptions?status=&categoryId=` | 200 `{ subscriptions }` por próxima renovación · 400 · 401  |
| `GET /api/subscriptions/export`              | 200 CSV adjunto · 401                                       |
| `PATCH /api/subscriptions/:id`               | 200 `{ subscription }` · 400 · 401 · 403 · 404              |
| `DELETE /api/subscriptions/:id`              | 204 · 401 · 404                                             |
| `POST /api/subscriptions/:id/status`         | 200 `{ subscription }` · 400 · 401 · 403 · 404 · 409        |
| `GET /api/categories`                        | 200 `{ categories }` por nombre · 401                       |
| `POST /api/categories`                       | 201 `{ category }` · 400 · 401 · 403 · 409 `NAME_TAKEN`     |
| `PATCH /api/categories/:id`                  | 200 `{ category }` · 400 · 401 · 403 · 404 · 409            |
| `DELETE /api/categories/:id`                 | 204 · 401 · 404 · 409 `CATEGORY_IN_USE`                     |
| `GET /api/dashboard`                         | 200 `{ currencies }` · 401                                  |
| `POST /api/billing/checkout`                 | 200 `{ url }` · 401 · 409 `ALREADY_PRO`                     |
| `POST /api/billing/webhook`                  | 200 `{ received }` · 400 `INVALID_SIGNATURE`                |
| `GET /api/account/alerts`                    | 200 `{ alertDaysBefore, alertsEnabled }` · 401              |
| `PATCH /api/account/alerts`                  | 200 `{ alertDaysBefore, alertsEnabled }` · 400 · 401        |
| `DELETE /api/account`                        | 204 y cookie borrada · 400 · 401 · 403 `INVALID_PASSWORD`   |
| `POST /api/jobs/renewal-alerts`              | 200 `{ sent, failed }` · 401 `UNAUTHORIZED`                 |

- La sesión viaja en la cookie `subtrack_session` (`HttpOnly`, `Secure`, `SameSite=Lax`), y en la base se guarda solo el hash del token.
- El usuario sale siempre de la sesión. Una suscripción o categoría ajena responde el mismo 404 que una inexistente ([ADR 0007](docs/adr/0007-aislamiento-por-usuario.md)).
- Cada suscripción se devuelve con `nextRenewal`, `monthlyCostCents` y `categoryId`, nunca con su dueño. Asignarle una categoría ajena o inexistente responde 400 `CATEGORY_NOT_FOUND`.
- El panel devuelve un bloque por moneda, sin convertir importes, con el total mensual, el anual y el desglose por categoría de las suscripciones activas ([ADR 0008](docs/adr/0008-totales-del-panel-de-gastos.md)).
- El plan Free permite hasta 5 suscripciones activas. Crear o reanudar con 5 activas responde 403 `FREE_PLAN_LIMIT_REACHED`. Con más de 5, por ejemplo después de dejar Pro, editar responde 403 `FREE_PLAN_READ_ONLY`. Borrar, pausar y cancelar siempre se permiten. Los 403 traen `upgrade: { plan: "pro", message }`.
- El checkout devuelve la URL de Stripe, pero el plan solo cambia con el webhook firmado: `checkout.session.completed` activa Pro y `customer.subscription.deleted` lo baja a Free. Un evento repetido o atrasado no tiene efecto ([ADR 0009](docs/adr/0009-limite-free-y-pagos-con-stripe.md)).
- Las categorías son de Pro: en Free, crear, renombrar o asignar una categoría responde 403 `CATEGORIES_REQUIRE_PRO`. Listar y borrar categorías, sacarle la categoría a una suscripción y editarla sin cambiarla siguen disponibles.
- Cada usuario Pro recibe un email por renovación cuando faltan N días o menos (3 por defecto, de 1 a 30). El job de avisos lo llama un cron con `Authorization: Bearer <CRON_SECRET>`, y correrlo de más no duplica avisos ([ADR 0010](docs/adr/0010-avisos-de-renovacion.md)).
- La exportación devuelve todas las suscripciones en el orden del listado, como CSV RFC 4180 con BOM UTF-8 e importes en unidades (`10.99`), en cualquier plan. Las celdas que empiezan como una fórmula llevan un apóstrofo adelante, para que la planilla no las ejecute.
- Borrar la cuenta pide `{ password }` y borra todos los datos del usuario. Si es Pro, primero cancela la suscripción en Stripe: si Stripe falla, la cuenta queda y se puede reintentar ([ADR 0011](docs/adr/0011-exportacion-csv-y-borrado-de-cuenta.md)).

### Estados de una suscripción

| Desde \ Acción | `pause`  | `resume` | `cancel`    |
| -------------- | -------- | -------- | ----------- |
| `active`       | `paused` | —        | `cancelled` |
| `paused`       | —        | `active` | `cancelled` |
| `cancelled`    | —        | —        | —           |

Una acción que no figura responde 409 `INVALID_TRANSITION`. Una suscripción pausada o cancelada no tiene próxima renovación, cuesta 0 por mes y va al final del listado (RN-06).

## Decisiones (ADR)

1. [Dominio puro, independiente del framework y la base de datos](docs/adr/0001-dominio-puro-independiente.md)
2. [Fechas como strings ISO de calendario y "hoy" inyectado](docs/adr/0002-fechas-iso-de-calendario.md)
3. [Importes en centavos enteros](docs/adr/0003-importes-en-centavos.md)
4. [GitFlow con merge commits](docs/adr/0004-gitflow-con-merge-commits.md)
5. [Capas, ports y composition root](docs/adr/0005-capas-ports-y-composition-root.md)
6. [Sesiones en la base de datos con cookie HttpOnly](docs/adr/0006-sesiones-en-base-de-datos.md)
7. [Aislamiento por usuario](docs/adr/0007-aislamiento-por-usuario.md)
8. [Totales del panel de gastos](docs/adr/0008-totales-del-panel-de-gastos.md)
9. [Límite del plan Free y pagos con Stripe](docs/adr/0009-limite-free-y-pagos-con-stripe.md)
10. [Avisos de renovación](docs/adr/0010-avisos-de-renovacion.md)
11. [Exportación a CSV y borrado de cuenta](docs/adr/0011-exportacion-csv-y-borrado-de-cuenta.md)
12. [E2E con un doble local de Stripe](docs/adr/0012-e2e-con-un-doble-local-de-stripe.md)
13. [Despliegue en Vercel y Neon, con el cron en GitHub Actions](docs/adr/0013-despliegue-en-vercel-y-neon.md)

## Cómo correrlo

Requiere Node 22 o 24 y Docker.

```bash
npm install
cp .env.example .env   # DATABASE_URL y TEST_DATABASE_URL apuntan al Postgres de Docker
npm run db:up          # levanta PostgreSQL 17 en el puerto 5432
npm run db:migrate     # aplica las migraciones
npm run dev            # http://localhost:3000
```

`npm run db:down` apaga la base. Los datos quedan en un volumen de Docker.

### Pagos con Stripe (modo test)

La app funciona sin Stripe. Las variables solo se exigen al usar `/api/billing/*`.

1. En el dashboard de Stripe, con **Test mode** activado, creá un producto "Pro" con un precio recurrente.
2. Completá en `.env`:
   - `STRIPE_SECRET_KEY`: la clave `sk_test_...`.
   - `STRIPE_PRICE_ID`: el `price_...` del producto Pro.
   - `APP_URL`: la URL de la app.
3. Reenviá los webhooks a la app con la [Stripe CLI](https://docs.stripe.com/stripe-cli) y copiá el `whsec_...` que muestra en `STRIPE_WEBHOOK_SECRET`:

   ```bash
   stripe listen --forward-to localhost:3000/api/billing/webhook
   ```

4. Pagá con la tarjeta de prueba `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.

### Avisos de renovación

Los avisos los dispara un cron que llama al job una vez por día. Definí `CRON_SECRET` en `.env` con un valor largo y aleatorio. Por ahora los mails se escriben en el log del servidor.

```bash
curl -X POST http://localhost:3000/api/jobs/renewal-alerts \
  -H "Authorization: Bearer $CRON_SECRET"
```

En el despliegue lo dispara el workflow programado `renewal-alerts.yml` (ver [Despliegue](#despliegue)). Correrlo más de una vez por día no manda avisos repetidos.

## Despliegue

Producción corre en [Vercel](https://vercel.com) con Postgres en [Neon](https://neon.tech), y un workflow de GitHub Actions dispara los avisos una vez por día ([ADR 0013](docs/adr/0013-despliegue-en-vercel-y-neon.md)). Todo entra en los planes gratuitos, y el repo no tiene secretos: se cargan en cada servicio.

1. **Base en Neon.** Creá un proyecto y copiá dos cadenas de conexión desde _Connect_:
   - la **pooled** (el host tiene `-pooler`), para `DATABASE_URL`;
   - la **directa** (sin `-pooler`), para `DIRECT_DATABASE_URL`. Las migraciones la necesitan.
2. **App en Vercel.** Importá el repo de GitHub. Vercel detecta Next.js y usa el script `vercel-build`, que aplica las migraciones y después compila. En _Settings → Environment Variables_ cargá, solo para **Production**:

   | Variable                | Valor                                                                |
   | ----------------------- | -------------------------------------------------------------------- |
   | `DATABASE_URL`          | Cadena pooled de Neon                                                |
   | `DIRECT_DATABASE_URL`   | Cadena directa de Neon                                               |
   | `APP_URL`               | La URL de producción, por ejemplo `https://subtrack.vercel.app`      |
   | `CRON_SECRET`           | Un valor largo y aleatorio, por ejemplo de `openssl rand -base64 32` |
   | `STRIPE_SECRET_KEY`     | `sk_test_...` del dashboard de Stripe en **Test mode**               |
   | `STRIPE_PRICE_ID`       | `price_...` del producto Pro                                         |
   | `STRIPE_WEBHOOK_SECRET` | `whsec_...` del endpoint del paso 3                                  |

   Solo `main` se despliega (`vercel.json` apaga las demás ramas), y las variables son solo de Production: nada fuera de producción toca su base.

3. **Webhook de Stripe.** En el dashboard, con **Test mode** activado, en _Developers → Webhooks_ agregá el endpoint `https://<tu-app>/api/billing/webhook` con los eventos `checkout.session.completed` y `customer.subscription.deleted`. Copiá su _signing secret_ en `STRIPE_WEBHOOK_SECRET` y volvé a desplegar, porque las variables nuevas se toman en el próximo despliegue.
4. **Avisos diarios.** En GitHub, en _Settings → Secrets and variables → Actions_:
   - en _Variables_, `APP_URL` con la misma URL de producción;
   - en _Secrets_, `CRON_SECRET` con el mismo valor que en Vercel.

   El workflow corre todos los días a las 12:00 UTC. Para probarlo, usá _Run workflow_ en la pestaña Actions: responde `{ "sent": …, "failed": … }`. Los mails se escriben en los logs de Vercel.

5. **Probar el pago.** Registrate en la app, pasá a Pro con la tarjeta de prueba `4242 4242 4242 4242` y fijate que el plan cambie a Pro.

## Tests y calidad

```bash
npm test                  # tests unitarios, sin base de datos
npm run test:watch        # modo TDD
npm run test:integration  # contra Postgres, en el schema "test" (necesita db:up)
npm run test:coverage     # unitarios + integración con cobertura (dominio >= 90 %, global >= 80 %)
npm run test:e2e          # Playwright contra la app compilada (necesita db:up; la primera vez: npx playwright install chromium)
npm run lint
npm run typecheck
npm run format:check
```

Los tests de integración aplican las migraciones al schema `test` antes de correr, así nunca tocan los datos de desarrollo. En el CI corren contra un servicio de Postgres.

Los E2E compilan la app y la levantan en el puerto 3100, con un schema `e2e` propio. Para el pago levantan un doble local de Stripe en el puerto 3101: la app crea el checkout contra él, el usuario paga en una página de prueba y el doble manda el webhook firmado. Así se prueba el flujo completo sin red ni credenciales ([ADR 0012](docs/adr/0012-e2e-con-un-doble-local-de-stripe.md)). En el CI corren después del build, y si fallan el reporte de Playwright queda como artifact.

| Tipo        | Cantidad | Qué cubren                                                                                      |
| ----------- | -------- | ----------------------------------------------------------------------------------------------- |
| Unitarios   | 518      | Dominio (100 % líneas y ramas), casos de uso y adaptadores sin base ni red                      |
| Integración | 259      | Repositorios de Prisma, endpoints, autorización por endpoint y rendimiento (RNF-06)             |
| E2E         | 75       | Registro y login, suscripciones y panel, categorías, upgrade a Pro, cuenta y pantallas angostas |

## Flujo de trabajo

- **GitFlow**: `main` (releases con tag), `develop` (integración), `feature/*`, `release/*`, `hotfix/*`.
- **Merge**: merge commit (`--no-ff`) para conservar los commits del ciclo TDD.
- **Commits**: Conventional Commits. Cada comportamiento nace de un `test:` en rojo, seguido de `feat:` en verde y opcionalmente `refactor:`.
