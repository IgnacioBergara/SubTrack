import { toIsoDate } from "@/domain/calendar-date";
import {
  type SubscriptionValidationError,
  validateSubscription,
} from "@/domain/subscription-validation";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import { type SubscriptionView, toSubscriptionView } from "./subscription-view";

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
export function makeUpdateSubscription({ subscriptions, clock }: UpdateSubscriptionDeps) {
  return async function updateSubscription({
    userId,
    id,
    changes,
  }: UpdateSubscriptionInput): Promise<UpdateSubscriptionResult> {
    // Primero la propiedad: a quien no es dueño no se le valida nada, así no aprende nada.
    const current = await subscriptions.findOwned(userId, id);
    if (!current) return NOT_FOUND;

    // Se valida la suscripción tal como quedaría, no solo los campos que cambian.
    const validation = validateSubscription({
      name: changes.name ?? current.name,
      amountCents: changes.amountCents ?? current.amountCents,
      cycle: changes.cycle ?? current.cycle,
      startDate: changes.startDate ?? current.startDate,
      currency: changes.currency ?? current.currency,
    });
    if (!validation.ok) {
      return { ok: false, error: "VALIDATION_FAILED", errors: validation.errors };
    }

    // Si la borraron entre la lectura y la escritura, updateOwned no encuentra nada.
    const updated = await subscriptions.updateOwned(userId, id, validation.value);
    if (!updated) return NOT_FOUND;

    return { ok: true, subscription: toSubscriptionView(updated, toIsoDate(clock.now())) };
  };
}

const NOT_FOUND = { ok: false, error: "NOT_FOUND" } as const;
