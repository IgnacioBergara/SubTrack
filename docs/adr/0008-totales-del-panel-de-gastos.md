# ADR 0008: Totales del panel de gastos

- **Estado:** aceptada
- **Fecha:** 2026-11-30

## Contexto

RF-11 pide un panel con el total mensual, el total anual y el desglose por categoría de las suscripciones activas. Calcularlo plantea tres preguntas que no tienen una única respuesta correcta:

- **Monedas.** Cada suscripción guarda su moneda (v0.3) y nada se convierte. Sumar 10 USD y 500 UYU en un solo total da un número sin sentido, y convertir exige cotizaciones, una fuente externa y una fecha de referencia.
- **Redondeo del mensual.** El costo mensual de cada suscripción ya se muestra redondeado al centavo en el listado (RN-04). Si el panel calcula el total con los importes sin redondear, puede diferir en algunos centavos de la suma de lo que el usuario ve en el listado.
- **Coherencia entre total y desglose.** Si el total y cada categoría se calculan por separado, el desglose puede no sumar exacto al total.

## Decisión

- **Un bloque por moneda, sin conversión.** El panel devuelve `currencies`: un total mensual, un total anual y un desglose por cada moneda que tenga suscripciones activas, ordenados por código. Una moneda cuyas suscripciones están todas pausadas o canceladas no aparece.
- **El mensual suma los mensuales ya redondeados.** Cada suscripción aporta el mismo `monthlyCostCents` que muestra el listado, así el panel y el listado coinciden al centavo.
- **El anual es exacto.** Todos los ciclos tienen una cantidad entera de cobros por año (52, 12, 4 y 1), así que el costo anual se calcula sin redondeo. Por eso el anual puede no ser exactamente 12 veces el mensual: un semanal de 10,00 cuesta 43,33 por mes y 520,00 por año.
- **Los totales son la suma del desglose.** Primero se acumula cada categoría y después el total de la moneda se calcula sumando las categorías, así siempre cuadran.
- **El cálculo es una función pura del dominio.** `summarizeExpenses` recibe las suscripciones y devuelve el resumen. El caso de uso solo trae los datos del usuario y agrega los nombres de las categorías.

## Consecuencias

- El cliente muestra un bloque por moneda. Si en el futuro se agrega conversión, puede sumarse un total convertido sin cambiar los totales por moneda.
- La relación entre anual y mensual no es una multiplicación, y los tests lo documentan con el caso semanal.
- El panel se calcula en memoria con las suscripciones activas del usuario. Alcanza para los volúmenes de un usuario (RNF-06 mide 500 suscripciones). Si creciera mucho, la suma podría pasar a la base sin cambiar el contrato de la API.
