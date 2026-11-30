import { toIsoDate } from "@/domain/calendar-date";
import {
  type SubscriptionValidationError,
  validateSubscription,
} from "@/domain/subscription-validation";
import type { CategoryRepository } from "./ports/category-repository";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import { type SubscriptionView, toSubscriptionView } from "./subscription-view";

export type { SubscriptionView } from "./subscription-view";

export interface CreateSubscriptionInput {
  /** Usuario autenticado; viene de la sesión, nunca del body. */
  userId: string;
  name: string;
  amountCents: number;
  cycle: string;
  startDate: string;
  currency: string;
  /** RF-10: id de una categoría propia; sin él (o null), queda sin categoría. */
  categoryId?: string | null;
}

export type CreateSubscriptionResult =
  | { ok: true; subscription: SubscriptionView }
  | { ok: false; errors: (SubscriptionValidationError | "CATEGORY_NOT_FOUND")[] };

export interface CreateSubscriptionDeps {
  subscriptions: SubscriptionRepository;
  categories: CategoryRepository;
  clock: Clock;
}

/** RF-06: crea una suscripción del usuario autenticado y devuelve su próxima renovación. */
export function makeCreateSubscription({ subscriptions, clock }: CreateSubscriptionDeps) {
  return async function createSubscription({
    userId,
    ...data
  }: CreateSubscriptionInput): Promise<CreateSubscriptionResult> {
    const validation = validateSubscription(data);
    if (!validation.ok) return validation;

    // Un único instante: el estado "activa" empieza en el mismo momento que define "hoy".
    const now = clock.now();
    const subscription = await subscriptions.create({
      userId,
      ...validation.value,
      status: "active",
      statusChangedAt: now,
      categoryId: null, // Pendiente (RF-10): asignar la categoría pedida.
    });

    return { ok: true, subscription: toSubscriptionView(subscription, toIsoDate(now)) };
  };
}
