import { getAlertSettings, updateAlertSettings } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../../authenticate";

/**
 * GET /api/account/alerts (RF-14)
 * 200 { alertDaysBefore, alertsEnabled } · 401
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  return Response.json(await getAlertSettings({ userId }));
}

/**
 * PATCH /api/account/alerts { alertDaysBefore } (RF-14, RN-09)
 * 200 { alertDaysBefore, alertsEnabled } · 400 { errors: ["INVALID_BODY" | "ALERT_DAYS_INVALID"] }
 * · 401
 */
export async function PATCH(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const alertDaysBefore = await readAlertDaysBefore(request);
  if (alertDaysBefore === null) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const result = await updateAlertSettings({ userId, alertDaysBefore });
  if (!result.ok) return Response.json({ errors: [result.error] }, { status: 400 });

  return Response.json(result.settings);
}

/** RNF-04: el body tiene que ser un objeto con `alertDaysBefore` numérico; si no, null. */
async function readAlertDaysBefore(request: Request): Promise<number | null> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;

  const { alertDaysBefore } = body as Record<string, unknown>;
  return typeof alertDaysBefore === "number" ? alertDaysBefore : null;
}
