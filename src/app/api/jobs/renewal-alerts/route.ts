import { sendRenewalAlerts } from "@/infrastructure/container";
import { isCronAuthorized, unauthorized } from "../cron-auth";

/**
 * POST /api/jobs/renewal-alerts (RF-14): lo dispara un cron, no un usuario.
 * Header `Authorization: Bearer <CRON_SECRET>`.
 * 200 { sent, failed } · 401 { errors: ["UNAUTHORIZED"] }
 */
export async function POST(request: Request): Promise<Response> {
  if (!isCronAuthorized(request)) return unauthorized();

  // Correrlo dos veces no duplica avisos (RN-09): el cron puede reintentar sin miedo.
  return Response.json(await sendRenewalAlerts());
}
