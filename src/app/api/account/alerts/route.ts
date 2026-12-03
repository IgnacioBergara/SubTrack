/**
 * GET /api/account/alerts (RF-14)
 * 200 { alertDaysBefore, alertsEnabled } · 401
 */
export async function GET(request: Request): Promise<Response> {
  // Pendiente (RF-14)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}

/**
 * PATCH /api/account/alerts { alertDaysBefore } (RF-14, RN-09)
 * 200 { alertDaysBefore, alertsEnabled } · 400 { errors: ["INVALID_BODY" | "ALERT_DAYS_INVALID"] }
 * · 401
 */
export async function PATCH(request: Request): Promise<Response> {
  // Pendiente (RF-14)
  void request;
  return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
}
