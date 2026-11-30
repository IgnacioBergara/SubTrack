/**
 * GET /api/dashboard (RF-11)
 * 200 { currencies } · 401
 */
export async function GET(request: Request): Promise<Response> {
  // Pendiente (RF-11)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
