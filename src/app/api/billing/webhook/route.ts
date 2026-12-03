import { handleBillingWebhook } from "@/infrastructure/container";

const INVALID_SIGNATURE = { errors: ["INVALID_SIGNATURE"] };

/**
 * POST /api/billing/webhook (RF-13): lo llama Stripe, no el usuario; no usa la sesión.
 * 200 { received: true } · 400 { errors: ["INVALID_SIGNATURE"] }
 */
export async function POST(request: Request): Promise<Response> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json(INVALID_SIGNATURE, { status: 400 });

  // La firma se calcula sobre el cuerpo exacto: se lee como texto, sin parsear.
  const payload = await request.text();
  const result = await handleBillingWebhook({ payload, signature });
  if (!result.ok) return Response.json(INVALID_SIGNATURE, { status: 400 });

  // También para eventos sin efecto: un 200 evita que Stripe los reintente.
  return Response.json({ received: true });
}
