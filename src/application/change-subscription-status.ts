import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import type { SubscriptionView } from "./subscription-view";

export interface ChangeSubscriptionStatusInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  id: string;
  /** "pause", "resume" o "cancel", tal como llega del body. */
  action: string;
}

export type ChangeSubscriptionStatusResult =
  | { ok: true; subscription: SubscriptionView }
  | { ok: false; error: "ACTION_INVALID" | "NOT_FOUND" | "INVALID_TRANSITION" };

export interface ChangeSubscriptionStatusDeps {
  subscriptions: SubscriptionRepository;
  clock: Clock;
}

/** RF-09: pausa, reanuda o cancela una suscripción propia y registra cuándo. */
export function makeChangeSubscriptionStatus(_deps: ChangeSubscriptionStatusDeps) {
  return async function changeSubscriptionStatus(
    _input: ChangeSubscriptionStatusInput,
  ): Promise<ChangeSubscriptionStatusResult> {
    throw new Error("Not implemented");
  };
}
