/**
 * POST /api/billing/webhook (RF-13): lo llama Stripe, no el usuario; no usa la sesión.
 * 200 { received: true } · 400 { errors: ["INVALID_SIGNATURE"] }
 */
export async function POST(request: Request): Promise<Response> {
  // Pendiente (RF-13)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
