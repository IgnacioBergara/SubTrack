import { createSubscription, listSubscriptions } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../authenticate";
import { planLimitResponse } from "../plan-limit-response";
import { isCategoryReference } from "./category-reference";

/**
 * GET /api/subscriptions?status=&categoryId= (RF-07)
 * 200 { subscriptions } ordenadas por próxima renovación · 400 { errors: ["STATUS_INVALID"] }
 * · 401 { errors: ["UNAUTHENTICATED"] }
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  // null (sin parámetro) significa sin filtro; "" se pasa tal cual y el caso de uso lo rechaza.
  const params = new URL(request.url).searchParams;
  const status = params.get("status") ?? undefined;
  // Una categoría ajena o inexistente solo da una lista vacía: no revela nada.
  const categoryId = params.get("categoryId") ?? undefined;

  const result = await listSubscriptions({ userId, status, categoryId });
  if (!result.ok) return Response.json({ errors: [result.error] }, { status: 400 });

  return Response.json({ subscriptions: result.subscriptions });
}

/**
 * POST /api/subscriptions (RF-06)
 * 201 { subscription } · 400 { errors } · 401 { errors: ["UNAUTHENTICATED"] }
 * · 403 { errors: ["FREE_PLAN_LIMIT_REACHED"], upgrade } (RF-12)
 */
export async function POST(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const body = await readSubscriptionBody(request);
  if (!body) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const result = await createSubscription({ ...body, userId });
  if (!result.ok) {
    if ("error" in result && result.error === "CATEGORIES_REQUIRE_PRO") {
      // Pendiente (RF-12)
      return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
    }
    if ("error" in result) return planLimitResponse(result.error);
    return Response.json({ errors: result.errors }, { status: 400 });
  }

  return Response.json({ subscription: result.subscription }, { status: 201 });
}

interface SubscriptionBody {
  name: string;
  amountCents: number;
  cycle: string;
  startDate: string;
  currency: string;
  categoryId: string | null;
}

/**
 * RNF-04: valida la forma del body. Solo copia los campos conocidos, así un userId
 * u otro campo extra que venga en el body nunca llega al caso de uso.
 */
async function readSubscriptionBody(request: Request): Promise<SubscriptionBody | null> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;

  const {
    name,
    amountCents,
    cycle,
    startDate,
    currency,
    categoryId = null,
  } = body as Record<string, unknown>;
  if (
    typeof name !== "string" ||
    typeof amountCents !== "number" ||
    typeof cycle !== "string" ||
    typeof startDate !== "string" ||
    typeof currency !== "string" ||
    !isCategoryReference(categoryId)
  ) {
    return null;
  }

  return { name, amountCents, cycle, startDate, currency, categoryId };
}
