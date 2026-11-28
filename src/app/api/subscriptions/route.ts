/**
 * POST /api/subscriptions (RF-06)
 * 201 { subscription } · 400 { errors } · 401 { errors: ["UNAUTHENTICATED"] }
 */
export async function POST(_request: Request): Promise<Response> {
  throw new Error("Not implemented");
}
