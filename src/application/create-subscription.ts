import { toIsoDate } from "@/domain/calendar-date";
import {
  type SubscriptionValidationError,
  validateSubscription,
} from "@/domain/subscription-validation";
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
}

export type CreateSubscriptionResult =
  | { ok: true; subscription: SubscriptionView }
  | { ok: false; errors: SubscriptionValidationError[] };

export interface CreateSubscriptionDeps {
  subscriptions: SubscriptionRepository;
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
    });

    return { ok: true, subscription: toSubscriptionView(subscription, toIsoDate(now)) };
  };
}
