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
    // Un Pro no tiene nada que comprar: no se abre un segundo pago.
    if ((await users.findPlan(userId)) === "pro") return { ok: false, error: "ALREADY_PRO" };

    const { url } = await payments.createCheckout({ userId });
    return { ok: true, url };
  };
}
