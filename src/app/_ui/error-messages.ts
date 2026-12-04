/** Lo que ve el usuario cuando la API responde un código que la interfaz no conoce. */
export const FALLBACK_MESSAGE = "Algo salió mal. Probá de nuevo.";

/** El mensaje en español de un código de error de la API. */
export function errorMessage(code: string): string {
  // Pendiente (RF-04, RF-05)
  void code;
  throw new Error("Not implemented");
}

/** Los mensajes de los `errors` de una respuesta de la API, sin repetir. */
export function errorMessagesFrom(body: unknown): string[] {
  // Pendiente (RF-04, RF-05)
  void body;
  throw new Error("Not implemented");
}
