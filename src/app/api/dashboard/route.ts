import { getExpenseDashboard } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../authenticate";

/**
 * GET /api/dashboard (RF-11)
 * 200 { currencies } · 401
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  return Response.json(await getExpenseDashboard({ userId }));
}
