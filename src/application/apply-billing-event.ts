import type { BillingEvent } from "./ports/payment-gateway";
import type { PlanChangeOutcome, UserRepository } from "./ports/user-repository";

export type { BillingEvent } from "./ports/payment-gateway";

/** applied: cambió el plan · ignored: el evento es repetido o más viejo que el último. */
export type ApplyBillingEventResult =
  | { ok: true; outcome: "applied" | "ignored" }
  | { ok: false; error: "USER_NOT_FOUND" };

const RESULTS: Record<PlanChangeOutcome, ApplyBillingEventResult> = {
  changed: { ok: true, outcome: "applied" },
  // Repetido o atrasado: ya hay un cambio igual o más nuevo aplicado.
  stale: { ok: true, outcome: "ignored" },
  not_found: { ok: false, error: "USER_NOT_FOUND" },
};

export interface ApplyBillingEventDeps {
  users: UserRepository;
}

/** RF-13: el webhook activa o desactiva Pro, y procesar un evento dos veces no cambia nada. */
export function makeApplyBillingEvent({ users }: ApplyBillingEventDeps) {
  return async function applyBillingEvent(event: BillingEvent): Promise<ApplyBillingEventResult> {
    // RF-16: Pro recuerda su suscripción en la pasarela; al volver a Free ya no hay ninguna.
    const [plan, gatewaySubscriptionId] =
      event.type === "pro_activated"
        ? (["pro", event.gatewaySubscriptionId] as const)
        : (["free", null] as const);
    const outcome = await users.changePlanIfNewer(
      event.userId,
      plan,
      event.occurredAt,
      gatewaySubscriptionId,
    );
    return RESULTS[outcome];
  };
}
