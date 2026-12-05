import { errorMessage, errorMessagesFrom } from "../_ui/error-messages";

/** Lo que la interfaz necesita saber de una respuesta fallida de la API de categorías. */
export interface CategoryFailure {
  errors: string[];
  /** RF-12: un 403 es siempre del plan; el aviso suma el link al plan Pro. */
  upgrade: boolean;
}

/** Los mensajes de una respuesta fallida. Un 404 acá es de una categoría, no de una suscripción. */
export async function categoryFailure(response: Response): Promise<CategoryFailure> {
  if (response.status === 404) {
    return { errors: [errorMessage("CATEGORY_NOT_FOUND")], upgrade: false };
  }
  return {
    errors: errorMessagesFrom(await response.json().catch(() => null)),
    upgrade: response.status === 403,
  };
}

/** Manda `{ name }` como JSON. */
export function sendName(url: string, method: "POST" | "PATCH", name: string): Promise<Response> {
  return fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}
