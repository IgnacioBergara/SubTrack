/** Lo que ve el usuario cuando la API responde un código que la interfaz no conoce. */
export const FALLBACK_MESSAGE = "Algo salió mal. Probá de nuevo.";

/** Los códigos de error de la API, explicados para quien usa la app. */
const MESSAGES = new Map<string, string>([
  ["EMAIL_INVALID", "El email no es válido."],
  ["PASSWORD_TOO_SHORT", "La contraseña debe tener al menos 8 caracteres."],
  ["PASSWORD_TOO_LONG", "La contraseña es demasiado larga."],
  ["EMAIL_TAKEN", "Ya existe una cuenta con ese email."],
  ["INVALID_CREDENTIALS", "Email o contraseña incorrectos."],
  ["INVALID_BODY", "Revisá los datos del formulario."],
  ["UNAUTHENTICATED", "Tu sesión venció. Volvé a iniciar sesión."],
  ["NAME_REQUIRED", "Poné un nombre."],
  // Propio del formulario: el importe escrito no se puede leer como número.
  ["AMOUNT_INVALID", "Escribí el importe como un número, por ejemplo 10,99."],
  ["AMOUNT_NOT_POSITIVE", "El importe tiene que ser mayor que 0."],
  ["AMOUNT_NOT_INTEGER", "El importe admite hasta dos decimales."],
  ["CYCLE_INVALID", "Elegí un ciclo de cobro."],
  ["START_DATE_INVALID", "La fecha de inicio no es válida."],
  ["CURRENCY_INVALID", "La moneda tiene que ser un código de 3 letras, como USD."],
  ["NOT_FOUND", "Esa suscripción ya no existe."],
  ["INVALID_TRANSITION", "Esa acción no se puede hacer con el estado actual de la suscripción."],
  ["ALERT_DAYS_INVALID", "Elegí un número entero de días entre 1 y 30."],
  ["INVALID_PASSWORD", "La contraseña no es correcta."],
  ["NAME_TOO_LONG", "El nombre admite hasta 40 caracteres."],
  ["NAME_TAKEN", "Ya tenés una categoría con ese nombre."],
  ["CATEGORY_IN_USE", "Esa categoría tiene suscripciones. Sacáselas antes de borrarla."],
  ["CATEGORY_NOT_FOUND", "Esa categoría ya no existe."],
]);

/** El mensaje en español de un código de error de la API. */
export function errorMessage(code: string): string {
  // Un Map y no un objeto: "toString" y compañía no son códigos.
  return MESSAGES.get(code) ?? FALLBACK_MESSAGE;
}

/**
 * Los mensajes de los `errors` de una respuesta de la API, sin repetir. Si el plan no
 * permite la acción, el servidor ya manda el mensaje de upgrade listo para mostrar (RF-12).
 */
export function errorMessagesFrom(body: unknown): string[] {
  const upgrade = readUpgradeMessage(body);
  if (upgrade) return [upgrade];

  const codes = readErrorCodes(body);
  if (codes.length === 0) return [FALLBACK_MESSAGE];
  return [...new Set(codes.map(errorMessage))];
}

function readField(body: unknown, field: string): unknown {
  if (typeof body !== "object" || body === null) return undefined;
  return (body as Record<string, unknown>)[field];
}

/** Los códigos de `{ errors: [...] }`; cualquier otra forma no trae ninguno. */
function readErrorCodes(body: unknown): string[] {
  const errors = readField(body, "errors");
  if (!Array.isArray(errors)) return [];
  return errors.filter((code): code is string => typeof code === "string");
}

/** El texto de `{ upgrade: { message } }`, o null. */
function readUpgradeMessage(body: unknown): string | null {
  const message = readField(readField(body, "upgrade"), "message");
  return typeof message === "string" ? message : null;
}
