import { toIsoDate } from "@/domain/calendar-date";
import { toListedViews } from "./list-subscriptions";
import type { CategoryRepository } from "./ports/category-repository";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import { toSubscriptionsCsv } from "./subscriptions-csv";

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
export function makeExportSubscriptions({
  subscriptions,
  categories,
  clock,
}: ExportSubscriptionsDeps) {
  return async function exportSubscriptions({
    userId,
  }: {
    userId: string;
  }): Promise<SubscriptionsExport> {
    const today = toIsoDate(clock.now());
    const [found, owned] = await Promise.all([
      subscriptions.findByUser(userId),
      categories.findByUser(userId),
    ]);
    const nameOf = new Map(owned.map((category) => [category.id, category.name]));

    // Mismas vistas y mismo orden que el listado: el CSV muestra lo mismo que la pantalla.
    const rows = toListedViews(found, today).map((view) => ({
      ...view,
      categoryName: view.categoryId === null ? null : (nameOf.get(view.categoryId) ?? null),
    }));

    return { filename: `subtrack-suscripciones-${today}.csv`, csv: toSubscriptionsCsv(rows) };
  };
}
