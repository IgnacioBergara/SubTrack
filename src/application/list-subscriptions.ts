import { toIsoDate } from "@/domain/calendar-date";
import { isSubscriptionStatus, type Subscription } from "@/domain/subscription";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import { type SubscriptionView, toSubscriptionView } from "./subscription-view";

export interface ListSubscriptionsInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  /** Filtro opcional tal como llega del query string. */
  status?: string;
  /** RF-07: filtro opcional por categoría. */
  categoryId?: string;
}

export type ListSubscriptionsResult =
  | { ok: true; subscriptions: SubscriptionView[] }
  | { ok: false; error: "STATUS_INVALID" };

export interface ListSubscriptionsDeps {
  subscriptions: SubscriptionRepository;
  clock: Clock;
}

/** RF-07: las suscripciones del usuario, ordenadas por próxima renovación. */
export function makeListSubscriptions({ subscriptions, clock }: ListSubscriptionsDeps) {
  return async function listSubscriptions({
    userId,
    status,
    categoryId,
  }: ListSubscriptionsInput): Promise<ListSubscriptionsResult> {
    if (status !== undefined && !isSubscriptionStatus(status)) {
      return { ok: false, error: "STATUS_INVALID" };
    }

    const found = await subscriptions.findByUser(userId, { status, categoryId });
    return { ok: true, subscriptions: toListedViews(found, toIsoDate(clock.now())) };
  };
}

/**
 * RF-07: las vistas en el orden del listado. La próxima renovación depende de "hoy", así
 * que el orden se calcula acá y no en la base. También lo usa la exportación (RF-15).
 */
export function toListedViews(found: Subscription[], today: string): SubscriptionView[] {
  // Las fechas ISO se comparan como texto; a igual fecha, el nombre deja el orden estable.
  return found
    .map((subscription) => toSubscriptionView(subscription, today))
    .sort(byNextRenewalThenName);
}

/** Más allá de cualquier fecha ISO: las que no se renuevan (RN-06) quedan al final. */
const NO_RENEWAL = "9999-99-99";

function byNextRenewalThenName(a: SubscriptionView, b: SubscriptionView): number {
  return (
    compareText(a.nextRenewal ?? NO_RENEWAL, b.nextRenewal ?? NO_RENEWAL) ||
    a.name.localeCompare(b.name)
  );
}

/** Comparación por código de carácter, que es el orden cronológico de las fechas ISO. */
function compareText(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
}
