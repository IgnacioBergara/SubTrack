/**
 * POST /api/billing/checkout (RF-13)
 * 200 { url } · 401 · 409 { errors: ["ALREADY_PRO"] }
 */
export async function POST(request: Request): Promise<Response> {
  // Pendiente (RF-13)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
