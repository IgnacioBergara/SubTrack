/** Contexto que Next pasa a los handlers de una ruta dinámica. */
interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/categories/:id { name } (RF-10)
 * 200 { category } · 400 · 401 · 404 si no existe o es ajena · 409 { errors: ["NAME_TAKEN"] }
 */
export async function PATCH(_request: Request, _context: RouteContext): Promise<Response> {
  throw new Error("Not implemented");
}

/**
 * DELETE /api/categories/:id (RF-10)
 * 204 · 401 · 404 si no existe o es ajena · 409 { errors: ["CATEGORY_IN_USE"] }
 */
export async function DELETE(_request: Request, _context: RouteContext): Promise<Response> {
  throw new Error("Not implemented");
}
