# ADR 0009: Límite del plan Free y pagos con Stripe

- **Estado:** aceptada
- **Fecha:** 2026-12-03

## Contexto

RF-12 limita el plan Free a 5 suscripciones activas (RN-07) y pide que, al dejar Pro con más de 5, las suscripciones queden en solo lectura hasta bajar de 5 (RN-10). RF-13 suma el upgrade a Pro con Stripe en modo test, confirmado por webhook. Eso deja varias preguntas abiertas:

- **Qué cuenta como sumar una activa.** Crear suma una, pero reanudar una pausada también. Pausar, cancelar y borrar restan.
- **Qué significa "hasta bajar de 5".** Si se toma literal, un usuario con exactamente 5 activas seguiría en solo lectura, aunque un usuario Free puede tener 5 y editarlas.
- **Qué código HTTP usar.** 402 Payment Required suena adecuado, pero el estándar lo deja reservado y los clientes no le dan un trato uniforme.
- **Concurrencia.** Revisar el límite y después crear son dos pasos separados.
- **Webhooks.** Stripe puede mandar un evento más de una vez, en cualquier orden y con reintentos. Sus marcas de tiempo tienen precisión de segundos.

## Decisión

- **Una regla pura en el dominio.** `checkPlanLimit(plan, activeCount, action)` decide con dos acciones:
  - `activate` (crear o reanudar) se bloquea con 5 o más activas: `FREE_PLAN_LIMIT_REACHED`.
  - `edit` se bloquea solo con más de 5: `FREE_PLAN_READ_ONLY`.
  - Pausar, cancelar y borrar nunca se limitan, para que siempre haya forma de volver a quedar dentro del límite.
  - Pro no tiene límite.
- **"Hasta bajar de 5" significa hasta no superar el límite.** Con 5 activas se edita normalmente, igual que cualquier usuario Free. La solo lectura es solo para quien tiene más de las que el plan permite.
- **El límite se revisa después del dueño.** En editar y cambiar de estado, una suscripción ajena responde 404 antes que cualquier 403, para no revelar que existe ([ADR 0007](0007-aislamiento-por-usuario.md)). Cambiar de estado solo consulta el plan cuando el destino es `active`.
- **403 con información de upgrade.** El usuario está autenticado pero su plan no permite la acción. El cuerpo trae `errors` como el resto de la API, y además `upgrade: { plan: "pro", message }` para que la UI ofrezca el pago sin traducir códigos.
- **Carrera aceptada.** Dos altas simultáneas con 4 activas pueden pasar las dos el control y dejar 6. Cerrarlo exigiría un bloqueo por usuario o una restricción en la base. Para un límite comercial, el costo no se justifica: el usuario queda en solo lectura, y la regla de `edit` cubre ese estado.
- **El webhook es la única fuente del plan.** El checkout no cambia nada. Solo un webhook con firma válida cambia el plan, porque es lo único que confirma el pago.
- **Idempotencia con `users.plan_changed_at`.** Cada evento trae su instante. Un UPDATE condicional aplica el cambio solo si ese instante es estrictamente posterior al último cambio guardado. Los eventos repetidos o atrasados no tienen efecto y responden 200 igual, así Stripe no los reintenta. No hace falta una tabla de eventos procesados.
- **Solo dos eventos de Stripe.**
  - `checkout.session.completed` activa Pro, salvo que el pago esté `unpaid`. El usuario sale de `client_reference_id`.
  - `customer.subscription.deleted` vuelve a Free. El usuario sale de `metadata.userId`, que se carga al crear el checkout.
  - Eventos como `customer.subscription.updated` o `invoice.paid` llegan en el mismo segundo que el alta. Con precisión de segundos, el orden entre ellos sería ambiguo y la regla de "estrictamente posterior" descartaría uno. Con dos eventos separados en el tiempo, eso no pasa.
- **Stripe detrás de un port.** `PaymentGateway` expone `createCheckout` y `parseWebhook`. Los casos de uso no conocen a Stripe. El container arma el adaptador recién en el primer uso, con las claves de las variables de entorno.

## Consecuencias

- La regla del plan se prueba sin base y sin HTTP. Los casos de uso y las rutas solo verifican que se consulte en el momento correcto.
- Un usuario puede quedar con 6 activas por la carrera. Queda en solo lectura, no en un estado inválido.
- Un pago fallido que Stripe resuelve más tarde (`invoice.payment_failed`, cobros asíncronos) no cambia el plan hasta que Stripe borre la suscripción. Para el modo test alcanza. Si hiciera falta reaccionar antes, se puede sumar un evento y desempatar por el ID del evento.
- Si Stripe borra la suscripción y después el usuario vuelve a pagar en el mismo segundo, el segundo evento se descartaría. Es un caso que el flujo real no produce.
- Los tests no usan la red: el adaptador recibe un cliente HTTP falso, y los webhooks se firman con el propio SDK de Stripe.
