/** Contexto que Next pasa a los handlers de una ruta dinámica. */
interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/subscriptions/:id/status { action: "pause" | "resume" | "cancel" } (RF-09)
 * 200 { subscription } · 400 { errors: ["INVALID_BODY" | "ACTION_INVALID"] } · 401
 * · 404 { errors: ["NOT_FOUND"] } si no existe o es ajena · 409 { errors: ["INVALID_TRANSITION"] }
 */
export async function POST(_request: Request, _context: RouteContext): Promise<Response> {
  throw new Error("Not implemented");
}
