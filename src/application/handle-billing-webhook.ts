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
  return async function handleBillingWebhook(
    input: HandleBillingWebhookInput,
  ): Promise<HandleBillingWebhookResult> {
    // Pendiente (RF-13)
    void [payments, users, input];
    throw new Error("Not implemented");
  };
}
