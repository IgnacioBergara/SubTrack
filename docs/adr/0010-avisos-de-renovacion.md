# ADR 0010: Avisos de renovación

- **Estado:** aceptada
- **Fecha:** 2026-12-03

## Contexto

RF-14 pide avisos de renovación por email, con el envío detrás de una interfaz que se pueda probar con un doble. RN-09 fija las reglas:

- el aviso sale cuando faltan N días o menos (3 por defecto, configurable);
- cada renovación se avisa una sola vez;
- correr el proceso dos veces el mismo día no duplica avisos.

La letra pone los avisos por email, igual que las categorías, en el plan Pro.

Quedaban abiertas varias preguntas:

- **Quién configura N:** cada usuario, o un valor global para toda la app.
- **Cómo se dispara el proceso:** en un servidor sin estado no hay un "proceso que corre todos los días". Algo externo tiene que llamarlo.
- **Cómo evitar duplicados:** el proceso puede correr dos veces seguidas, o dos instancias a la vez si el cron reintenta.
- **Qué hacer si falla el envío:** el mail puede fallar después de que el proceso decidió avisar.

## Decisión

- **N es de cada usuario.** Se guarda en `users.alert_days_before`, con 3 por defecto, y se cambia con `PATCH /api/account/alerts`.
  - El dominio valida que sea un entero de 1 a 30. La base repite el control con un `CHECK`, por si algún camino se saltea el dominio.
  - Un usuario Free puede ajustar N: no recibe avisos, pero el valor queda listo para cuando pase a Pro. `alertsEnabled` le dice si hoy le llegan.
- **El aviso se calcula sobre la próxima renovación.** `isRenewalAlertDue` compara los días que faltan con N. Como la próxima renovación siempre es posterior a hoy, el aviso sale entre 1 y N días antes.
- **Un aviso se identifica por suscripción y fecha de renovación.** La tabla `renewal_alerts` tiene un índice único sobre ese par.
  - Al pasar la renovación, la fecha siguiente es otra clave, así que vuelve a avisar.
  - Si se borra la suscripción, sus avisos se borran con ella.
- **Se reserva antes de enviar.**
  - Por cada aviso que corresponde, el proceso primero inserta la fila con `INSERT … ON CONFLICT DO NOTHING`. Solo si la inserción ocurrió, manda el mail.
  - Si dos corridas compiten, la base deja insertar una sola fila: la otra no manda nada.
  - Si el envío falla, la fila se borra, para que la próxima corrida lo reintente.
- **Como mucho una vez, antes que alguna vez de más.** El caso que queda abierto es que el proceso se caiga entre la reserva y el envío: ese aviso no sale. Mandar primero y registrar después invierte el riesgo, con mails duplicados ante cualquier corte. Un aviso perdido es más tolerable que avisos repetidos, y el usuario igual ve la próxima renovación en el listado.
- **El proceso es un endpoint protegido.**
  - `POST /api/jobs/renewal-alerts` corre los avisos y responde `{ sent, failed }`. Es `POST` porque tiene efectos.
  - Exige `Authorization: Bearer <CRON_SECRET>`. Sin `CRON_SECRET` configurado, rechaza todos los pedidos.
  - El secreto se compara en tiempo constante, sobre hashes SHA-256, para no filtrar ni el contenido ni el largo.
  - Cualquier scheduler puede llamarlo, por ejemplo un workflow programado de GitHub Actions, el cron de la plataforma donde se despliegue o un cron del sistema.
- **El email está detrás de `EmailSender`.**
  - El caso de uso solo arma el asunto y el texto.
  - En los tests se usa un doble que registra lo enviado y puede fallar a pedido.
  - En la app, `LogEmailSender` escribe cada mail en el log. Para un proveedor real (SMTP, Resend, SES) alcanza con otro adaptador en el container.
- **Las categorías también son de Pro.** En Free responden 403 `CATEGORIES_REQUIRE_PRO` al crear, renombrar o asignar. Se puede listar, borrar, sacar una categoría y editar sin cambiarla, con el mismo criterio que la solo lectura de RN-10: un downgrade no borra ni bloquea los datos que el usuario ya tiene.

## Consecuencias

- Los avisos no dependen de dónde se despliegue la app, pero alguien tiene que programar el cron. Mientras no haya un despliegue, el endpoint existe y no lo llama nadie.
- Correr el job de más es inofensivo. Si el cron reintenta o se dispara a mano, no se duplican mails.
- Un aviso puede perderse si el proceso se corta justo después de reservarlo. No hay un barrido de reservas viejas: si hiciera falta, se puede guardar el instante del envío y reintentar las reservas sin envío confirmado.
- El proceso recorre los usuarios Pro y sus suscripciones activas en memoria, de a uno. Para el volumen de un portfolio alcanza. Si creciera, la selección de avisos podría pasar a una consulta, sin cambiar los puertos ni el endpoint.
- Los mails llegan en texto plano y en español, con el monto en el formato del listado (coma decimal) y la fecha ISO.
