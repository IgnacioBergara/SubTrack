# ADR 0012: E2E con un doble local de Stripe

- **Estado:** aceptada
- **Fecha:** 2026-12-04

## Contexto

RNF-03 pide pocos tests E2E sobre los flujos principales: registro, crear una suscripción y pasar a Pro. La rúbrica pide además que los RF de prioridad M funcionen de punta a punta, "incluido el pago en modo test".

Hasta la 1.0.0 la app era solo API, así que hacían falta pantallas. Para el E2E del pago quedaban tres opciones:

- **Stripe real en modo test:** el E2E completa el checkout alojado con la tarjeta de prueba y recibe el webhook con Stripe CLI. Es lo más fiel, pero necesita claves en el CI, depende de la red y de la interfaz de Stripe, y cualquier cambio de esa interfaz rompe el test.
- **Una pasarela falsa dentro de la app,** elegida por una variable de entorno. Es lo más simple, pero no pasa por el adaptador de Stripe ni por la verificación de la firma del webhook, que son justo lo que más importa probar.
- **Un doble local de Stripe:** un servidor que habla el mismo protocolo que Stripe, contra el que corre la app sin cambios.

## Decisión

- **Pantallas mínimas sobre la API que ya existía.**
  - Las páginas son server components que llaman a los casos de uso del container, con el usuario de la cookie de sesión, como `authenticate` en la API.
  - Los formularios son componentes de cliente que llaman a los endpoints JSON. Las reglas las valida el servidor: el formulario solo traduce sus códigos de error a mensajes en español.
- **E2E con Playwright contra la app compilada.**
  - La app corre en el puerto 3100 con un schema `e2e` propio, que se migra y se vacía al empezar.
  - Cada test usa emails únicos, así no hay que limpiar entre tests ni importa el orden.
  - En el CI corren después del build, contra el mismo Postgres de servicio.
- **Un doble local de Stripe** (`tests/e2e/fake-stripe.ts`), que arranca y se apaga con el global setup de Playwright.
  - Imita `POST /v1/checkout/sessions` y exige la clave de test, como la API real.
  - Sirve una página de pago de prueba. Al pagar, firma un `checkout.session.completed` con el secreto de test, se lo manda al endpoint de webhooks de la app y redirige a la `success_url`.
  - La app no sabe que es un doble: la variable opcional `STRIPE_API_BASE_URL` cambia el protocolo, el host y el puerto del SDK, y nada más. Fuera de los tests no se define.
- **La prueba con Stripe real queda manual,** documentada en el README: `stripe listen` y la tarjeta de prueba.

## Consecuencias

- El E2E del upgrade recorre todo el camino propio: el botón, el endpoint de checkout, el adaptador de Stripe, la verificación de la firma, el webhook y el cambio de plan. Corre en el CI sin secretos ni red.
- El doble no prueba la página de pago de Stripe ni su forma exacta de responder. Si Stripe cambia su API, el doble no se entera: los tests del adaptador con respuestas grabadas y la prueba manual en modo test cubren ese hueco.
- El doble imita solo lo que la app usa (crear el checkout y cancelar una suscripción). Si la app empieza a usar otra parte de Stripe, hay que sumarla al doble.
- Los E2E tardan alrededor de un minuto, más el build. Por eso hay pocos y cubren flujos, no casos borde: esos siguen en los tests unitarios y de integración.
