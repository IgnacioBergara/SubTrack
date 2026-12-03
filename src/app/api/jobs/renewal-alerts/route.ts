/**
 * POST /api/jobs/renewal-alerts (RF-14): lo dispara un cron, no un usuario.
 * Header `Authorization: Bearer <CRON_SECRET>`.
 * 200 { sent, failed } · 401 { errors: ["UNAUTHORIZED"] }
 */
export async function POST(request: Request): Promise<Response> {
  // Pendiente (RF-14)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
