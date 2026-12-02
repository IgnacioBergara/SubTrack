import { makeApplyBillingEvent } from "./apply-billing-event";
import type { PaymentGateway } from "./ports/payment-gateway";
import type { UserRepository } from "./ports/user-repository";

export interface HandleBillingWebhookInput {
  /** Cuerpo crudo del pedido, tal como llegó: la firma se calcula sobre estos bytes. */
  payload: string;
  signature: string;
}

/**
 * applied: cambió el plan · ignored: evento auténtico sin efecto (repetido, atrasado,
 * de un tipo que no se usa o de un usuario que ya no existe).
 */
export type HandleBillingWebhookResult =
  | { ok: true; outcome: "applied" | "ignored" }
  | { ok: false; error: "INVALID_SIGNATURE" };

export interface HandleBillingWebhookDeps {
  payments: PaymentGateway;
  users: UserRepository;
}

/** RF-13: verifica y aplica un webhook de la pasarela de pago. */
export function makeHandleBillingWebhook({ payments, users }: HandleBillingWebhookDeps) {
  const applyBillingEvent = makeApplyBillingEvent({ users });

  return async function handleBillingWebhook({
    payload,
    signature,
  }: HandleBillingWebhookInput): Promise<HandleBillingWebhookResult> {
    const parsed = payments.parseWebhook(payload, signature);
    if (!parsed.ok) return parsed;
    if (!parsed.event) return IGNORED;

    const result = await applyBillingEvent(parsed.event);
    // Un usuario que ya no existe no va a aparecer con reintentos: se da por procesado.
    return result.ok ? { ok: true, outcome: result.outcome } : IGNORED;
  };
}

const IGNORED = { ok: true, outcome: "ignored" } as const;
