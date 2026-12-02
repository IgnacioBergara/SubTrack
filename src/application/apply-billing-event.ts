import type { PlanChangeOutcome, UserRepository } from "./ports/user-repository";

/**
 * Lo que la pasarela de pago informa, ya traducido a términos de SubTrack. El adaptador
 * de Stripe convierte sus eventos a este formato (RNF-07).
 */
export interface BillingEvent {
  type: "pro_activated" | "pro_deactivated";
  userId: string;
  /** Cuándo ocurrió en la pasarela; ordena los eventos aunque lleguen desordenados. */
  occurredAt: Date;
}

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
    const plan = event.type === "pro_activated" ? "pro" : "free";
    const outcome = await users.changePlanIfNewer(event.userId, plan, event.occurredAt);
    return RESULTS[outcome];
  };
}
