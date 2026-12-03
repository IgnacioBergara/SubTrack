# ADR 0011: Exportación a CSV y borrado de cuenta

- **Estado:** aceptada
- **Fecha:** 2026-12-03

## Contexto

RF-15 pide exportar las suscripciones del usuario a CSV. RF-16 pide que el usuario pueda borrar su cuenta con todos sus datos.

Quedaban abiertas varias preguntas:

- **Qué columnas lleva el CSV** y en qué formato van los importes y las fechas.
- **Cómo evitar que el CSV sea un vector de ataque:** una planilla ejecuta como fórmula una celda que empieza con `=`, y el nombre de una suscripción lo escribe el usuario.
- **Qué pasa con la suscripción Pro al borrar la cuenta:** si la cuenta desaparece y Stripe sigue cobrando, el usuario paga por algo que ya no existe y no hay a quién avisarle.
- **Qué pasa si Stripe falla** en medio del borrado.
- **Cómo confirmar** que quien borra es el dueño de la cuenta, y no alguien con una sesión abierta en una computadora ajena.

## Decisión

### Exportación a CSV

- **El CSV muestra lo mismo que el listado.** Usa las mismas vistas (`toListedViews`) y el mismo orden, más el nombre de la categoría. No lleva ids internos: es para el usuario, no para reimportar.
- **Está disponible en todos los planes.** Llevarse los propios datos no debería depender de pagar.
- **El formato es el que cualquier planilla entiende sin configurar nada:**
  - RFC 4180, con líneas CRLF y comillas solo en los campos que las necesitan.
  - Importes en unidades con punto decimal (`10.99`). Las fechas siguen en ISO (ADR 0002).
  - BOM UTF-8 al principio, para que Excel no rompa los acentos.
- **Las celdas que parecen fórmulas se neutralizan.** Si un valor empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro, se le antepone un apóstrofo. La planilla lo muestra como texto y no lo ejecuta (CSV injection).
- **La respuesta es un adjunto que no se cachea.** El nombre es `subtrack-suscripciones-AAAA-MM-DD.csv` y va con `Cache-Control: no-store`, porque son datos personales.
- **El armado del CSV es una función pura** (`toSubscriptionsCsv`), probada sin base ni HTTP. La ruta solo agrega el BOM y los headers.

### Borrado de cuenta

- **Se pide la contraseña actual.** Una sesión abierta no alcanza para una acción irreversible. Si la cuenta ya no existe, la verificación tarda lo mismo y responde `INVALID_PASSWORD`, igual que el login (RNF-04).
- **Se guarda el id de la suscripción de Stripe.** El webhook de checkout lo guarda en `users.gateway_subscription_id` junto con el plan, con la misma regla de "solo si es más nuevo" (ADR 0009). Al volver a Free se limpia.
- **Primero se cancela en Stripe, después se borra.**
  - Si Stripe falla, el error se propaga y la cuenta queda intacta: el usuario puede reintentar.
  - Al revés (borrar y después cancelar), una falla dejaría una suscripción cobrando sin cuenta y sin forma de reintentar desde la app.
  - La cancelación es inmediata, sin esperar al fin del período: la cuenta deja de existir ya.
- **Cancelar es idempotente.** Si Stripe responde `resource_missing`, la suscripción ya no existe y se toma como cancelada. Así un reintento después de una falla a medias no se traba.
- **El borrado lo hace la base.** Las claves foráneas con `ON DELETE CASCADE` borran sesiones, categorías, suscripciones y avisos en la misma sentencia que el usuario. La relación entre suscripción y categoría es `NO ACTION`, que se controla al final de la sentencia: deja borrar las dos juntas y sigue impidiendo borrar una categoría en uso.
- **El webhook posterior no rompe nada.** Cuando Stripe avisa que la suscripción se borró, el usuario ya no existe y el evento se ignora con 200 (ADR 0009).
- **La ruta borra la cookie de sesión.** Las sesiones ya se borraron con la cuenta; la cookie se limpia para que el navegador tampoco la guarde.

## Consecuencias

- El CSV no sirve para reimportar: le faltan los ids, y los importes están en unidades. Si hiciera falta una importación, conviene otro formato (JSON) en vez de forzar este.
- El borrado es definitivo. No hay papelera ni período de gracia: la confirmación con contraseña es la única protección contra un borrado por error.
- Si Stripe cancela pero la base falla después, la cuenta queda en Pro sin suscripción. El webhook de cancelación la vuelve a Free y limpia el id guardado, así que reintentar el borrado ya no pasa por Stripe.
- Stripe conserva su propio registro del cliente y de los pagos, como exige la contabilidad. SubTrack borra solo lo suyo.
