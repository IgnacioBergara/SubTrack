# ADR 0007: Aislamiento por usuario

- **Estado:** aceptada
- **Fecha:** 2026-11-30

## Contexto

Desde v0.3 cada usuario tiene sus propias suscripciones. RN-08 pide que un usuario solo pueda ver y modificar las suyas, y que pedir el id de otro usuario devuelva 404. RNF-05 pide que ningún endpoint devuelva datos de otro usuario y que eso esté probado en cada endpoint.

El aislamiento puede fallar de tres formas habituales:

- **El dueño se toma del cliente.** Si el `userId` viene en el body o en la URL, cualquiera puede crear o modificar datos a nombre de otro.
- **La propiedad se verifica aparte de la escritura.** Si primero se lee la suscripción, después se compara el dueño y recién entonces se escribe, queda una ventana entre los dos pasos.
- **El error delata que el recurso existe.** Un 403 para una suscripción ajena y un 404 para una inexistente permiten adivinar ids válidos. Lo mismo pasa si a quien no es dueño se le devuelve un error de validación o de transición.

## Decisión

- **El usuario sale siempre de la sesión.** Los endpoints protegidos obtienen el `userId` con `authenticate(request)`. Los body se leen campo por campo, así que un `userId` o un `status` enviados por el cliente se descartan antes de llegar al caso de uso.
- **El repositorio recibe siempre el `userId`.** `SubscriptionRepository` no tiene un `findById` suelto: tiene `findByUser`, `findOwned`, `updateOwned`, `updateStatusOwned` y `deleteOwned`. La propiedad forma parte de la misma consulta (`WHERE id = ? AND user_id = ?`), así que no existe la ventana entre verificar y escribir.
- **Una suscripción ajena se comporta igual que una inexistente.** Los dos casos devuelven `null` o `false` en el repositorio, `NOT_FOUND` en el caso de uso y el mismo `404 { errors: ["NOT_FOUND"] }` en la API.
- **La propiedad se verifica antes que cualquier otra regla.** A quien no es dueño no se le valida el body ni se le evalúa la transición de estado, así no puede deducir nada de la suscripción por el tipo de error.
- **La vista nunca incluye el dueño.** `toSubscriptionView` copia los campos uno por uno, en vez de copiar todo y quitar `userId`. Si `Subscription` suma un campo interno, no se filtra a la respuesta sin que alguien lo agregue a propósito.

## Consecuencias

- Cada endpoint tiene tests de autorización contra la base real: otro usuario recibe 404 y la suscripción queda intacta, un id inexistente recibe el mismo 404, y sin sesión se recibe 401.
- Un caso de uso nuevo que trabaje sobre una suscripción concreta tiene que pasar por un método `...Owned`. El port no ofrece otra forma de llegar a una suscripción por id.
- Para soporte o administración haría falta un acceso aparte y explícito. Hoy no existe.
