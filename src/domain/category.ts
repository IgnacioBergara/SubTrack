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
export function validateCategoryName(name: string): CategoryNameResult {
  const normalized = normalizeSpaces(name);
  if (normalized === "") return { ok: false, error: "NAME_REQUIRED" };
  if (normalized.length > MAX_CATEGORY_NAME_LENGTH) return { ok: false, error: "NAME_TOO_LONG" };
  return { ok: true, name: normalized };
}

/**
 * Clave para comparar nombres sin distinguir mayúsculas ni espacios:
 * "Streaming" y "  streaming " son la misma categoría para un usuario.
 */
export function categoryNameKey(name: string): string {
  return normalizeSpaces(name).toLowerCase();
}

/** Recorta los extremos y deja un solo espacio entre palabras (cualquier blanco cuenta). */
function normalizeSpaces(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}
