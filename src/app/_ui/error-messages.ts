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
]);

/** El mensaje en español de un código de error de la API. */
export function errorMessage(code: string): string {
  // Un Map y no un objeto: "toString" y compañía no son códigos.
  return MESSAGES.get(code) ?? FALLBACK_MESSAGE;
}

/** Los mensajes de los `errors` de una respuesta de la API, sin repetir. */
export function errorMessagesFrom(body: unknown): string[] {
  const codes = readErrorCodes(body);
  if (codes.length === 0) return [FALLBACK_MESSAGE];
  return [...new Set(codes.map(errorMessage))];
}

/** Los códigos de `{ errors: [...] }`; cualquier otra forma no trae ninguno. */
function readErrorCodes(body: unknown): string[] {
  if (typeof body !== "object" || body === null) return [];
  const { errors } = body as Record<string, unknown>;
  if (!Array.isArray(errors)) return [];
  return errors.filter((code): code is string => typeof code === "string");
}
