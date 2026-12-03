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

/** Edición parcial: solo se cambian los campos presentes, sin validar todavía. */
export interface SubscriptionEdit {
  name?: string;
  amountCents?: number;
  cycle?: string;
  startDate?: string;
  currency?: string;
  /** RF-10: id de una categoría propia, o null para dejarla sin categoría. */
  categoryId?: string | null;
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
  /** RF-12: un downgrade dejó más de 5 activas en Free; quedan en solo lectura (RN-10). */
  | { ok: false; error: "FREE_PLAN_READ_ONLY" }
  /** RF-12: asignar una categoría es del plan Pro; sacarla o conservarla no. */
  | { ok: false; error: CategoryAccessError }
  | {
      ok: false;
      error: "VALIDATION_FAILED";
      errors: (SubscriptionValidationError | "CATEGORY_NOT_FOUND")[];
    };

export interface UpdateSubscriptionDeps {
  subscriptions: SubscriptionRepository;
  categories: CategoryRepository;
  users: UserRepository;
  clock: Clock;
}

/** RF-08: el dueño edita su suscripción; una ajena se trata como inexistente (RN-08). */
export function makeUpdateSubscription({
  subscriptions,
  categories,
  users,
  clock,
}: UpdateSubscriptionDeps) {
  return async function updateSubscription({
    userId,
    id,
    changes,
  }: UpdateSubscriptionInput): Promise<UpdateSubscriptionResult> {
    // Primero la propiedad: a quien no es dueño no se le valida nada, así no aprende nada.
    const current = await subscriptions.findOwned(userId, id);
    if (!current) return NOT_FOUND;

    // RN-10: después de un downgrade con más de 5 activas, todo queda en solo lectura.
    const limit = await checkUserPlanLimit({ users, subscriptions }, userId, "edit");
    if (!limit.ok) return { ok: false, error: "FREE_PLAN_READ_ONLY" };

    // undefined = no se mencionó y se conserva; null = se saca la categoría.
    const categoryId = changes.categoryId === undefined ? current.categoryId : changes.categoryId;

    // RF-12: solo asignar una categoría nueva es de Pro. Sacarla o conservarla no, así
    // quien dejó Pro sigue editando sus suscripciones ya categorizadas.
    if (categoryId !== null && categoryId !== current.categoryId) {
      const access = await checkUserCategoryAccess(users, userId);
      if (!access.ok) return access;
    }

    // Se valida la suscripción tal como quedaría, no solo los campos que cambian.
    const validation = validateSubscription({
      name: changes.name ?? current.name,
      amountCents: changes.amountCents ?? current.amountCents,
      cycle: changes.cycle ?? current.cycle,
      startDate: changes.startDate ?? current.startDate,
      currency: changes.currency ?? current.currency,
    });

    const categoryOk =
      categoryId === current.categoryId || (await canUseCategory(categories, userId, categoryId));

    if (!validation.ok || !categoryOk) {
      return validationFailed([
        ...(validation.ok ? [] : validation.errors),
        ...(categoryOk ? [] : (["CATEGORY_NOT_FOUND"] as const)),
      ]);
    }

    try {
      // Si la borraron entre la lectura y la escritura, updateOwned no encuentra nada.
      const updated = await subscriptions.updateOwned(userId, id, {
        ...validation.value,
        categoryId,
      });
      if (!updated) return NOT_FOUND;
      return { ok: true, subscription: toSubscriptionView(updated, toIsoDate(clock.now())) };
    } catch (error) {
      if (error instanceof CategoryNotFoundError) return validationFailed(["CATEGORY_NOT_FOUND"]);
      throw error;
    }
  };
}

const NOT_FOUND = { ok: false, error: "NOT_FOUND" } as const;

function validationFailed(
  errors: (SubscriptionValidationError | "CATEGORY_NOT_FOUND")[],
): UpdateSubscriptionResult {
  return { ok: false, error: "VALIDATION_FAILED", errors };
}
