/**
 * GET /api/subscriptions/export (RF-15)
 * 200 text/csv como archivo adjunto · 401
 */
export async function GET(request: Request): Promise<Response> {
  // Pendiente (RF-15)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
