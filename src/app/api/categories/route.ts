/**
 * GET /api/categories (RF-10)
 * 200 { categories } por nombre · 401
 */
export async function GET(_request: Request): Promise<Response> {
  throw new Error("Not implemented");
}

/**
 * POST /api/categories { name } (RF-10)
 * 201 { category } · 400 { errors: ["INVALID_BODY" | "NAME_REQUIRED" | "NAME_TOO_LONG"] }
 * · 401 · 409 { errors: ["NAME_TAKEN"] }
 */
export async function POST(_request: Request): Promise<Response> {
  throw new Error("Not implemented");
}
