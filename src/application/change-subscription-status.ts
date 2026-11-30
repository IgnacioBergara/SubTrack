import { toIsoDate } from "@/domain/calendar-date";
import { applyStatusAction, isStatusAction } from "@/domain/subscription-status";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import { type SubscriptionView, toSubscriptionView } from "./subscription-view";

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
export function makeChangeSubscriptionStatus({
  subscriptions,
  clock,
}: ChangeSubscriptionStatusDeps) {
  return async function changeSubscriptionStatus({
    userId,
    id,
    action,
  }: ChangeSubscriptionStatusInput): Promise<ChangeSubscriptionStatusResult> {
    // Validar la acción no revela nada de la suscripción, así que puede ir primero.
    if (!isStatusAction(action)) return { ok: false, error: "ACTION_INVALID" };

    // La propiedad va antes que la transición: a quien no es dueño no se le dice el estado.
    const current = await subscriptions.findOwned(userId, id);
    if (!current) return NOT_FOUND;

    const transition = applyStatusAction(current.status, action);
    if (!transition.ok) return transition;

    const now = clock.now();
    const updated = await subscriptions.updateStatusOwned(userId, id, transition.status, now);
    if (!updated) return NOT_FOUND;

    return { ok: true, subscription: toSubscriptionView(updated, toIsoDate(now)) };
  };
}

const NOT_FOUND = { ok: false, error: "NOT_FOUND" } as const;
