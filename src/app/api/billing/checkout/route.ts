import { startCheckout } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../../authenticate";

/**
 * POST /api/billing/checkout (RF-13)
 * 200 { url } · 401 · 409 { errors: ["ALREADY_PRO"] }
 */
export async function POST(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const result = await startCheckout({ userId });
  // Ya es Pro: choca con el estado de la cuenta, como las transiciones inválidas.
  if (!result.ok) return Response.json({ errors: [result.error] }, { status: 409 });

  return Response.json({ url: result.url });
}
