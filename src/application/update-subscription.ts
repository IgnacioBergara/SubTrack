import type { SubscriptionValidationError } from "@/domain/subscription-validation";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import type { SubscriptionView } from "./subscription-view";

/** Edición parcial: solo se cambian los campos presentes, sin validar todavía. */
export interface SubscriptionEdit {
  name?: string;
  amountCents?: number;
  cycle?: string;
  startDate?: string;
  currency?: string;
}

export interface UpdateSubscriptionInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  id: string;
  changes: SubscriptionEdit;
}

export type UpdateSubscriptionResult =
  | { ok: true; subscription: SubscriptionView }
  | { ok: false; error: "NOT_FOUND" }
  | { ok: false; error: "VALIDATION_FAILED"; errors: SubscriptionValidationError[] };

export interface UpdateSubscriptionDeps {
  subscriptions: SubscriptionRepository;
  clock: Clock;
}

/** RF-08: el dueño edita su suscripción; una ajena se trata como inexistente (RN-08). */
export function makeUpdateSubscription(_deps: UpdateSubscriptionDeps) {
  return async function updateSubscription(
    _input: UpdateSubscriptionInput,
  ): Promise<UpdateSubscriptionResult> {
    throw new Error("Not implemented");
  };
}
