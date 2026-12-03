import { deleteCategory, renameCategory } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../../authenticate";
import { planLimitResponse } from "../../plan-limit-response";
import { nameErrorStatus, readName } from "../read-name";

/** Contexto que Next pasa a los handlers de una ruta dinámica. */
interface RouteContext {
  params: Promise<{ id: string }>;
}

const NOT_FOUND = { errors: ["NOT_FOUND"] };

/**
 * PATCH /api/categories/:id { name } (RF-10)
 * 200 { category } · 400 · 401 · 403 { errors: ["CATEGORIES_REQUIRE_PRO"], upgrade } en Free
 * · 404 si no existe o es ajena · 409 { errors: ["NAME_TAKEN"] }
 */
export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const name = await readName(request);
  if (name === null) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const { id } = await params;
  const result = await renameCategory({ userId, id, name });

  if (result.ok) return Response.json({ category: result.category });
  if (result.error === "NOT_FOUND") return Response.json(NOT_FOUND, { status: 404 });
  if (result.error === "CATEGORIES_REQUIRE_PRO") return planLimitResponse(result.error);
  return Response.json({ errors: [result.error] }, { status: nameErrorStatus(result.error) });
}

/**
 * DELETE /api/categories/:id (RF-10)
 * 204 · 401 · 404 si no existe o es ajena · 409 { errors: ["CATEGORY_IN_USE"] }
 */
export async function DELETE(request: Request, { params }: RouteContext): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const { id } = await params;
  const result = await deleteCategory({ userId, id });

  if (result.ok) return new Response(null, { status: 204 });
  if (result.error === "NOT_FOUND") return Response.json(NOT_FOUND, { status: 404 });
  return Response.json({ errors: [result.error] }, { status: 409 });
}
