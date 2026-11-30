/**
 * RF-10: en un body, una categoría se indica con su id, o con null para no tener ninguna.
 * Vive fuera de los route.ts porque Next solo permite exportar los métodos HTTP desde ellos.
 */
export function isCategoryReference(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}
