import { toIsoDate } from "@/domain/calendar-date";
import {
  type SubscriptionValidationError,
  validateSubscription,
} from "@/domain/subscription-validation";
import { canUseCategory } from "./category-ownership";
import type { CategoryRepository } from "./ports/category-repository";
import type { Clock } from "./ports/clock";
import {
  CategoryNotFoundError,
  type SubscriptionRepository,
} from "./ports/subscription-repository";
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
export function makeCreateSubscription({
  subscriptions,
  categories,
  clock,
}: CreateSubscriptionDeps) {
  return async function createSubscription({
    userId,
    categoryId = null,
    ...fields
  }: CreateSubscriptionInput): Promise<CreateSubscriptionResult> {
    // Todos los errores juntos: los de los campos y el de la categoría.
    const validation = validateSubscription(fields);
    const categoryOk = await canUseCategory(categories, userId, categoryId);
    if (!validation.ok || !categoryOk) {
      return {
        ok: false,
        errors: [
          ...(validation.ok ? [] : validation.errors),
          ...(categoryOk ? [] : (["CATEGORY_NOT_FOUND"] as const)),
        ],
      };
    }

    // Un único instante: el estado "activa" empieza en el mismo momento que define "hoy".
    const now = clock.now();
    try {
      const subscription = await subscriptions.create({
        userId,
        ...validation.value,
        status: "active",
        statusChangedAt: now,
        categoryId,
      });
      return { ok: true, subscription: toSubscriptionView(subscription, toIsoDate(now)) };
    } catch (error) {
      // La categoría se borró entre la verificación y la escritura.
      if (error instanceof CategoryNotFoundError)
        return { ok: false, errors: ["CATEGORY_NOT_FOUND"] };
      throw error;
    }
  };
}
