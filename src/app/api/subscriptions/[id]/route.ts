import type { SubscriptionEdit } from "@/application/update-subscription";
import { deleteSubscription, updateSubscription } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../../authenticate";
import { planLimitResponse } from "../../plan-limit-response";
import { isCategoryReference } from "../category-reference";

/** Contexto que Next pasa a los handlers de una ruta dinámica. */
interface RouteContext {
  params: Promise<{ id: string }>;
}

const NOT_FOUND = { errors: ["NOT_FOUND"] };

/**
 * PATCH /api/subscriptions/:id (RF-08)
 * 200 { subscription } · 400 { errors } · 401 · 404 { errors: ["NOT_FOUND"] } si no existe o es ajena
 * · 403 { errors: ["FREE_PLAN_READ_ONLY"], upgrade } con más de 5 activas en Free (RF-12)
 */
export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const changes = await readEditBody(request);
  if (!changes) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const { id } = await params;
  const result = await updateSubscription({ userId, id, changes });

  if (result.ok) return Response.json({ subscription: result.subscription });
  if (result.error === "NOT_FOUND") return Response.json(NOT_FOUND, { status: 404 });
  if (result.error === "FREE_PLAN_READ_ONLY") return planLimitResponse(result.error);
  if (result.error === "CATEGORIES_REQUIRE_PRO") {
    // Pendiente (RF-12)
    return Response.json({ errors: ["NOT_IMPLEMENTED"] }, { status: 501 });
  }
  return Response.json({ errors: result.errors }, { status: 400 });
}

/**
 * DELETE /api/subscriptions/:id (RF-08)
 * 204 · 401 · 404 { errors: ["NOT_FOUND"] } si no existe o es ajena
 */
export async function DELETE(request: Request, { params }: RouteContext): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const { id } = await params;
  const result = await deleteSubscription({ userId, id });

  if (!result.ok) return Response.json(NOT_FOUND, { status: 404 });
  return new Response(null, { status: 204 });
}

const TEXT_FIELDS = ["name", "cycle", "startDate", "currency"] as const;

/**
 * RNF-04: cada campo es opcional, pero si viene tiene que tener el tipo correcto. null no vale,
 * salvo en categoryId, donde significa "sin categoría".
 * Solo se copian los campos editables: status, userId o cualquier otro se descartan.
 */
async function readEditBody(request: Request): Promise<SubscriptionEdit | null> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;

  const fields = body as Record<string, unknown>;
  const changes: SubscriptionEdit = {};

  for (const field of TEXT_FIELDS) {
    if (!(field in fields)) continue;
    const value = fields[field];
    if (typeof value !== "string") return null;
    changes[field] = value;
  }

  if ("amountCents" in fields) {
    if (typeof fields.amountCents !== "number") return null;
    changes.amountCents = fields.amountCents;
  }

  if ("categoryId" in fields) {
    if (!isCategoryReference(fields.categoryId)) return null;
    changes.categoryId = fields.categoryId;
  }

  return changes;
}
