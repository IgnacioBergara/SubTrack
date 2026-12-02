import { changeSubscriptionStatus } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../../../authenticate";
import { planLimitResponse } from "../../../plan-limit-response";

/** Contexto que Next pasa a los handlers de una ruta dinámica. */
interface RouteContext {
  params: Promise<{ id: string }>;
}

/** Cada error del caso de uso con su código HTTP. */
const ERROR_STATUS = {
  ACTION_INVALID: 400,
  NOT_FOUND: 404,
  // La acción es válida, pero choca con el estado actual de la suscripción.
  INVALID_TRANSITION: 409,
} as const;

/**
 * POST /api/subscriptions/:id/status { action: "pause" | "resume" | "cancel" } (RF-09)
 * 200 { subscription } · 400 { errors: ["INVALID_BODY" | "ACTION_INVALID"] } · 401
 * · 403 { errors: ["FREE_PLAN_LIMIT_REACHED"], upgrade } al reanudar sobre el límite (RF-12)
 * · 404 { errors: ["NOT_FOUND"] } si no existe o es ajena · 409 { errors: ["INVALID_TRANSITION"] }
 */
export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const action = await readAction(request);
  if (action === null) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const { id } = await params;
  const result = await changeSubscriptionStatus({ userId, id, action });

  if (!result.ok) {
    if (result.error === "FREE_PLAN_LIMIT_REACHED") return planLimitResponse(result.error);
    return Response.json({ errors: [result.error] }, { status: ERROR_STATUS[result.error] });
  }
  return Response.json({ subscription: result.subscription });
}

/** RNF-04: el body tiene que ser un objeto con `action` de tipo string. */
async function readAction(request: Request): Promise<string | null> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;

  const { action } = body as Record<string, unknown>;
  return typeof action === "string" ? action : null;
}
