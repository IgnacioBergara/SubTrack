/** RF-10: una categoría propia de un usuario, como "Streaming" o "Trabajo". */
export interface Category {
  id: string;
  userId: string;
  name: string;
}

export const MAX_CATEGORY_NAME_LENGTH = 40;

export type CategoryNameError = "NAME_REQUIRED" | "NAME_TOO_LONG";

export type CategoryNameResult =
  | { ok: true; name: string }
  | { ok: false; error: CategoryNameError };

/**
 * RF-10: valida el nombre de una categoría y lo devuelve normalizado
 * (sin espacios al principio ni al final, y sin espacios repetidos en el medio).
 */
export function validateCategoryName(_name: string): CategoryNameResult {
  throw new Error("Not implemented");
}

/**
 * Clave para comparar nombres sin distinguir mayúsculas ni espacios:
 * "Streaming" y "  streaming " son la misma categoría para un usuario.
 */
export function categoryNameKey(_name: string): string {
  throw new Error("Not implemented");
}
