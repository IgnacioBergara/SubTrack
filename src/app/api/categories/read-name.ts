/** RNF-04: el body tiene que ser un objeto con `name` de tipo string; si no, null. */
export async function readName(request: Request): Promise<string | null> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;

  const { name } = body as Record<string, unknown>;
  return typeof name === "string" ? name : null;
}

/** Cada error de nombre con su código HTTP: 409 si choca con otra categoría, 400 si no. */
export function nameErrorStatus(error: string): number {
  return error === "NAME_TAKEN" ? 409 : 400;
}
