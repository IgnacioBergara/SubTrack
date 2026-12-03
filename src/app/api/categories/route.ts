import { createCategory, listCategories } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../authenticate";
import { planLimitResponse } from "../plan-limit-response";
import { nameErrorStatus, readName } from "./read-name";

/**
 * GET /api/categories (RF-10)
 * 200 { categories } por nombre · 401
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  return Response.json({ categories: await listCategories({ userId }) });
}

/**
 * POST /api/categories { name } (RF-10)
 * 201 { category } · 400 { errors: ["INVALID_BODY" | "NAME_REQUIRED" | "NAME_TOO_LONG"] }
 * · 401 · 403 { errors: ["CATEGORIES_REQUIRE_PRO"], upgrade } en Free (RF-12)
 * · 409 { errors: ["NAME_TAKEN"] }
 */
export async function POST(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const name = await readName(request);
  if (name === null) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const result = await createCategory({ userId, name });
  if (!result.ok) {
    if (result.error === "CATEGORIES_REQUIRE_PRO") return planLimitResponse(result.error);
    return Response.json({ errors: [result.error] }, { status: nameErrorStatus(result.error) });
  }
  return Response.json({ category: result.category }, { status: 201 });
}
