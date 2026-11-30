import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import type { SubscriptionView } from "./subscription-view";

export interface ListSubscriptionsInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  /** Filtro opcional tal como llega del query string. */
  status?: string;
}

export type ListSubscriptionsResult =
  | { ok: true; subscriptions: SubscriptionView[] }
  | { ok: false; error: "STATUS_INVALID" };

export interface ListSubscriptionsDeps {
  subscriptions: SubscriptionRepository;
  clock: Clock;
}

/** RF-07: las suscripciones del usuario, ordenadas por próxima renovación. */
export function makeListSubscriptions(_deps: ListSubscriptionsDeps) {
  return async function listSubscriptions(
    _input: ListSubscriptionsInput,
  ): Promise<ListSubscriptionsResult> {
    throw new Error("Not implemented");
  };
}
