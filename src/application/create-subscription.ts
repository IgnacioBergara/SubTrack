import { toIsoDate } from "@/domain/calendar-date";
import type { CategoryAccessError } from "@/domain/plan-limit";
import {
  type SubscriptionValidationError,
  validateSubscription,
} from "@/domain/subscription-validation";
import { canUseCategory } from "./category-ownership";
import { checkUserCategoryAccess, checkUserPlanLimit } from "./plan-guard";
import type { CategoryRepository } from "./ports/category-repository";
import type { Clock } from "./ports/clock";
import {
  CategoryNotFoundError,
  type SubscriptionRepository,
} from "./ports/subscription-repository";
import type { UserRepository } from "./ports/user-repository";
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
  | { ok: false; errors: (SubscriptionValidationError | "CATEGORY_NOT_FOUND")[] }
  /** RF-12: el plan Free ya tiene 5 activas (RN-07, RN-10). */
  | { ok: false; error: "FREE_PLAN_LIMIT_REACHED" }
  /** RF-12: asignar una categoría es del plan Pro. */
  | { ok: false; error: CategoryAccessError };

export interface CreateSubscriptionDeps {
  subscriptions: SubscriptionRepository;
  categories: CategoryRepository;
  users: UserRepository;
  clock: Clock;
}

/** RF-06: crea una suscripción del usuario autenticado y devuelve su próxima renovación. */
export function makeCreateSubscription({
  subscriptions,
  categories,
  users,
  clock,
}: CreateSubscriptionDeps) {
  return async function createSubscription({
    userId,
    categoryId = null,
    ...fields
  }: CreateSubscriptionInput): Promise<CreateSubscriptionResult> {
    // El límite va primero: con el cupo lleno no tiene sentido corregir el formulario.
    const limit = await checkUserPlanLimit({ users, subscriptions }, userId, "activate");
    if (!limit.ok) return { ok: false, error: "FREE_PLAN_LIMIT_REACHED" };

    // RF-12: crear sin categoría está en todos los planes; asignar una, solo en Pro.
    if (categoryId !== null) {
      const access = await checkUserCategoryAccess(users, userId);
      if (!access.ok) return access;
    }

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
