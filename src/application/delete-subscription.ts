import type { SubscriptionRepository } from "./ports/subscription-repository";

export interface DeleteSubscriptionInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  id: string;
}

export type DeleteSubscriptionResult = { ok: true } | { ok: false; error: "NOT_FOUND" };

export interface DeleteSubscriptionDeps {
  subscriptions: SubscriptionRepository;
}

/** RF-08: el dueño borra su suscripción; una ajena se trata como inexistente (RN-08). */
export function makeDeleteSubscription(_deps: DeleteSubscriptionDeps) {
  return async function deleteSubscription(
    _input: DeleteSubscriptionInput,
  ): Promise<DeleteSubscriptionResult> {
    throw new Error("Not implemented");
  };
}
