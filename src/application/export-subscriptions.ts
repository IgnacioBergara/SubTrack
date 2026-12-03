import type { CategoryRepository } from "./ports/category-repository";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";

export interface SubscriptionsExport {
  /** Nombre sugerido para la descarga, con la fecha de hoy. */
  filename: string;
  csv: string;
}

export interface ExportSubscriptionsDeps {
  subscriptions: SubscriptionRepository;
  categories: CategoryRepository;
  clock: Clock;
}

/** RF-15: todas las suscripciones del usuario, en el orden del listado, como CSV. */
export function makeExportSubscriptions(deps: ExportSubscriptionsDeps) {
  return async function exportSubscriptions({
    userId,
  }: {
    userId: string;
  }): Promise<SubscriptionsExport> {
    // Pendiente (RF-15)
    void [deps, userId];
    throw new Error("Not implemented");
  };
}
