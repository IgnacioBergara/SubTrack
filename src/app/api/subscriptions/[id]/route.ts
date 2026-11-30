/** Contexto que Next pasa a los handlers de una ruta dinámica. */
interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/subscriptions/:id (RF-08)
 * 200 { subscription } · 400 { errors } · 401 · 404 { errors: ["NOT_FOUND"] } si no existe o es ajena
 */
export async function PATCH(_request: Request, _context: RouteContext): Promise<Response> {
  throw new Error("Not implemented");
}

/**
 * DELETE /api/subscriptions/:id (RF-08)
 * 204 · 401 · 404 { errors: ["NOT_FOUND"] } si no existe o es ajena
 */
export async function DELETE(_request: Request, _context: RouteContext): Promise<Response> {
  throw new Error("Not implemented");
}
