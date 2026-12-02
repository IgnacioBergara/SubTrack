import type { PaymentGateway } from "./ports/payment-gateway";
import type { UserRepository } from "./ports/user-repository";

export interface StartCheckoutInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
}

export type StartCheckoutResult = { ok: true; url: string } | { ok: false; error: "ALREADY_PRO" };

export interface StartCheckoutDeps {
  users: UserRepository;
  payments: PaymentGateway;
}

/** RF-13: arranca el pago de Pro y devuelve la página de checkout de la pasarela. */
export function makeStartCheckout({ users, payments }: StartCheckoutDeps) {
  return async function startCheckout({
    userId,
  }: StartCheckoutInput): Promise<StartCheckoutResult> {
    // Pendiente (RF-13)
    void [users, payments, userId];
    throw new Error("Not implemented");
  };
}
